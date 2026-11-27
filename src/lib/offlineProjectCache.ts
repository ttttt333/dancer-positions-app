import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import { listOfflineOutboxDeviceIds } from "./offlineProjectOutbox";
import {
  summarizeProjectJson,
  type ProjectListSummary,
} from "./projectListSummary";

const DB_NAME = "choreocore_offline_projects_v1";
const DB_VERSION = 1;
const STORE = "libraries" as const;

export type OfflineProjectSnapshot = {
  id: number;
  name: string;
  json: unknown;
  updated_at: string;
  share_token: string | null;
  is_shared: boolean;
  cachedAt: number;
};

type LibraryRow = {
  userId: string;
  projects: OfflineProjectSnapshot[];
};

interface OfflineProjectDb extends DBSchema {
  [STORE]: {
    key: string;
    value: LibraryRow;
  };
}

export type DeviceProjectListItem = {
  id: number;
  name: string;
  updated_at: string;
  share_token: string | null;
  is_shared?: boolean;
} & ProjectListSummary;

export type DeviceProjectGetRow = {
  id: number;
  name: string;
  json: unknown;
  updated_at: string;
  share_token: string | null;
  fromDeviceCache: true;
};

let librarySource: "cloud" | "device" = "cloud";

/** 直前の一覧がクラウドか、この端末のコピーか。 */
export function noteProjectLibrarySource(source: "cloud" | "device"): void {
  librarySource = source;
}

export function projectLibraryCameFromDevice(): boolean {
  return librarySource === "device";
}

/**
 * 一覧取得より後にこの端末へ保存した作品は、古い一覧で上書きしない。
 * サーバー一覧に無く、取得開始より前のコピーは削除済みとして落とす。
 */
export function mergeOfflineLibrary(
  previous: OfflineProjectSnapshot[],
  incoming: OfflineProjectSnapshot[],
  fetchedAt: number,
  protectedIds: ReadonlySet<number> = new Set()
): OfflineProjectSnapshot[] {
  const keepLocal = (item: OfflineProjectSnapshot) =>
    item.cachedAt > fetchedAt || protectedIds.has(item.id);
  const prevById = new Map(previous.map((p) => [p.id, p]));
  const next: OfflineProjectSnapshot[] = incoming.map((item) => {
    const older = prevById.get(item.id);
    if (older && keepLocal(older)) return older;
    return item;
  });
  const seen = new Set(next.map((p) => p.id));
  for (const old of previous) {
    if (keepLocal(old) && !seen.has(old.id)) next.push(old);
  }
  next.sort((a, b) => (Date.parse(b.updated_at) || 0) - (Date.parse(a.updated_at) || 0));
  return next;
}

export function snapshotToListItem(item: OfflineProjectSnapshot): DeviceProjectListItem {
  return {
    id: item.id,
    name: item.name,
    updated_at: item.updated_at,
    share_token: item.share_token,
    is_shared: item.is_shared,
    ...summarizeProjectJson(item.json),
  };
}

export function snapshotToGetRow(item: OfflineProjectSnapshot): DeviceProjectGetRow {
  return {
    id: item.id,
    name: item.name,
    json: item.json,
    updated_at: item.updated_at,
    share_token: item.share_token,
    fromDeviceCache: true,
  };
}

const memory = new Map<string, OfflineProjectSnapshot[]>();
let dbPromise: Promise<IDBPDatabase<OfflineProjectDb>> | null = null;
let idbFailed = false;
let writeChain: Promise<void> = Promise.resolve();

function rememberMemory(userId: string, projects: OfflineProjectSnapshot[]): void {
  memory.set(userId, projects);
}

async function getDb(): Promise<IDBPDatabase<OfflineProjectDb> | null> {
  if (idbFailed || typeof indexedDB === "undefined") return null;
  if (!dbPromise) {
    dbPromise = openDB<OfflineProjectDb>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE, { keyPath: "userId" });
        }
      },
    }).catch(() => {
      idbFailed = true;
      dbPromise = null;
      return null as unknown as IDBPDatabase<OfflineProjectDb>;
    });
  }
  const db = await dbPromise;
  if (idbFailed || !db) return null;
  return db;
}

async function readRaw(userId: string): Promise<OfflineProjectSnapshot[]> {
  const db = await getDb();
  if (!db) return memory.get(userId) ?? [];
  try {
    const row = await db.get(STORE, userId);
    return row?.projects ?? memory.get(userId) ?? [];
  } catch {
    return memory.get(userId) ?? [];
  }
}

async function writeRaw(userId: string, projects: OfflineProjectSnapshot[]): Promise<void> {
  rememberMemory(userId, projects);
  const db = await getDb();
  if (!db) return;
  try {
    await db.put(STORE, { userId, projects });
  } catch {
    /* メモリ上のコピーは残す */
  }
}

function enqueue(task: () => Promise<void>): Promise<void> {
  const run = writeChain.then(task, task);
  writeChain = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

export async function readOfflineProjectLibrary(
  userId: string
): Promise<OfflineProjectSnapshot[]> {
  if (!userId) return [];
  const items = await readRaw(userId);
  return [...items].sort(
    (a, b) => (Date.parse(b.updated_at) || 0) - (Date.parse(a.updated_at) || 0)
  );
}

/** クラウドにまだない、このパソコンだけで作った作品。 */
export async function listLocalOnlyProjects(
  userId: string
): Promise<OfflineProjectSnapshot[]> {
  const items = await readOfflineProjectLibrary(userId);
  return items.filter((item) => item.id < 0);
}

export async function getOfflineProject(
  userId: string,
  id: number
): Promise<OfflineProjectSnapshot | null> {
  const items = await readRaw(userId);
  return items.find((p) => p.id === id) ?? null;
}

/** クラウド一覧の成功時。取得開始時刻より新しい端末コピーは残す。 */
export function replaceOfflineProjectLibrary(
  userId: string,
  incoming: OfflineProjectSnapshot[],
  fetchedAt: number
): Promise<void> {
  if (!userId) return Promise.resolve();
  return enqueue(async () => {
    const previous = await readRaw(userId);
    const protectedIds = new Set(await listOfflineOutboxDeviceIds(userId));
    await writeRaw(
      userId,
      mergeOfflineLibrary(previous, incoming, fetchedAt, protectedIds)
    );
  });
}

export function upsertOfflineProject(
  userId: string,
  snapshot: OfflineProjectSnapshot,
  opts?: { keepPreviousSharedFlag?: boolean }
): Promise<void> {
  if (!userId || !Number.isFinite(snapshot.id)) return Promise.resolve();
  return enqueue(async () => {
    const previous = await readRaw(userId);
    const prior = previous.find((p) => p.id === snapshot.id);
    const nextItem: OfflineProjectSnapshot = {
      ...snapshot,
      is_shared:
        opts?.keepPreviousSharedFlag && prior ? prior.is_shared : snapshot.is_shared,
    };
    const rest = previous.filter((p) => p.id !== snapshot.id);
    rest.push(nextItem);
    await writeRaw(userId, rest);
  });
}

export function removeOfflineProject(userId: string, id: number): Promise<void> {
  if (!userId) return Promise.resolve();
  return enqueue(async () => {
    const previous = await readRaw(userId);
    await writeRaw(
      userId,
      previous.filter((p) => p.id !== id)
    );
  });
}

/** テスト用。本番のログアウトでは消さない（再ログイン後のオフライン閲覧を残す）。 */
export async function clearOfflineProjectCacheForTests(): Promise<void> {
  memory.clear();
  librarySource = "cloud";
  const db = await getDb();
  if (!db) return;
  try {
    await db.clear(STORE);
  } catch {
    /* ignore */
  }
}

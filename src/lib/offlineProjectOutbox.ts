import { openDB, type DBSchema, type IDBPDatabase } from "idb";

const DB_NAME = "choreocore_offline_outbox_v1";
const DB_VERSION = 1;
const STORE = "pending" as const;

/** ネット復帰後にクラウドへ送る、このパソコン上の保存。 */
export type OfflineOutboxItem = {
  key: string;
  userId: string;
  /** ライブラリと編集 URL で使う ID。未作成の作品は負の数。 */
  deviceId: number;
  /** クラウド上の作品 ID。未作成なら null。 */
  serverId: number | null;
  name: string;
  json: unknown;
  savedAt: string;
  /** オフラインになる前に知っていたクラウドの updated_at。これより新しいクラウドは上書きしない。 */
  baseUpdatedAt: string | null;
};

interface OutboxDb extends DBSchema {
  [STORE]: {
    key: string;
    value: OfflineOutboxItem;
    indexes: { "by-user": string };
  };
}

const memory = new Map<string, OfflineOutboxItem>();
let dbPromise: Promise<IDBPDatabase<OutboxDb>> | null = null;
let idbFailed = false;

function outboxKey(userId: string, deviceId: number): string {
  return `${userId}:${deviceId}`;
}

export function allocateLocalProjectId(now: number = Date.now()): number {
  const n = Math.floor(now);
  return n > 0 ? -n : -1;
}

async function getDb(): Promise<IDBPDatabase<OutboxDb> | null> {
  if (idbFailed || typeof indexedDB === "undefined") return null;
  if (!dbPromise) {
    dbPromise = openDB<OutboxDb>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE)) {
          const store = db.createObjectStore(STORE, { keyPath: "key" });
          store.createIndex("by-user", "userId");
        }
      },
    }).catch(() => {
      idbFailed = true;
      dbPromise = null;
      return null as unknown as IDBPDatabase<OutboxDb>;
    });
  }
  const db = await dbPromise;
  if (idbFailed || !db) return null;
  return db;
}

export async function enqueueOfflineProjectSave(
  item: Omit<OfflineOutboxItem, "key">
): Promise<OfflineOutboxItem> {
  const row: OfflineOutboxItem = {
    ...item,
    key: outboxKey(item.userId, item.deviceId),
  };
  memory.set(row.key, row);
  const db = await getDb();
  if (db) {
    try {
      await db.put(STORE, row);
    } catch {
      /* メモリに残す */
    }
  }
  return row;
}

export async function listOfflineProjectSaves(
  userId: string
): Promise<OfflineOutboxItem[]> {
  if (!userId) return [];
  const db = await getDb();
  if (!db) {
    return [...memory.values()].filter((item) => item.userId === userId);
  }
  try {
    return await db.getAllFromIndex(STORE, "by-user", userId);
  } catch {
    return [...memory.values()].filter((item) => item.userId === userId);
  }
}

export async function listOfflineOutboxDeviceIds(userId: string): Promise<number[]> {
  const items = await listOfflineProjectSaves(userId);
  return items.map((item) => item.deviceId);
}

export async function removeOfflineProjectSave(
  userId: string,
  deviceId: number
): Promise<void> {
  const key = outboxKey(userId, deviceId);
  memory.delete(key);
  const db = await getDb();
  if (!db) return;
  try {
    await db.delete(STORE, key);
  } catch {
    /* ignore */
  }
}

export async function clearOfflineProjectOutboxForTests(): Promise<void> {
  memory.clear();
  const db = await getDb();
  if (!db) return;
  try {
    await db.clear(STORE);
  } catch {
    /* ignore */
  }
}

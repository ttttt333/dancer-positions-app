import { projectApi } from "../api/client";
import { isServerNewerThanKnown } from "./projectConflict";
import { removeOfflineProject, upsertOfflineProject } from "./offlineProjectCache";
import { isOfflineFailure, readOfflineUser, readPersistedSupabaseUser } from "./offlineSession";
import {
  allocateLocalProjectId,
  enqueueOfflineProjectSave,
  listOfflineProjectSaves,
  removeOfflineProjectSave,
  type OfflineOutboxItem,
} from "./offlineProjectOutbox";

export const OFFLINE_PROJECT_UPLOADED_EVENT = "choreocore:offline-project-uploaded";

export type OfflineProjectUploadedDetail = {
  fromDeviceId: number;
  serverId: number;
  updatedAt: string;
  shareToken: string | null;
};

type ReplayDeps = {
  get: typeof projectApi.get;
  update: typeof projectApi.update;
  create: typeof projectApi.create;
};

export type ReplayResult = "uploaded" | "created" | "skipped" | "wait";

/**
 * 保留中の端末保存をクラウドへ送るか決める。
 * クラウドの方が新しいときは上書きしない。
 */
export function decideOutboxReplay(
  item: Pick<OfflineOutboxItem, "serverId" | "baseUpdatedAt">,
  remote: { updatedAt: string } | "device" | "offline"
): ReplayResult {
  if (remote === "offline" || remote === "device") return "wait";
  if (item.serverId == null) return "created";
  if (isServerNewerThanKnown(item.baseUpdatedAt, remote.updatedAt)) return "skipped";
  return "uploaded";
}

/** クラウドへ届けるまで、このパソコンの作品コピーと送信待ちに残す。 */
export async function parkProjectOnThisComputer(opts: {
  userId: string;
  serverId: number | null;
  name: string;
  json: unknown;
  baseUpdatedAt: string | null;
}): Promise<number> {
  const deviceId =
    opts.serverId != null && opts.serverId !== 0
      ? opts.serverId
      : allocateLocalProjectId();
  const savedAt = new Date().toISOString();
  await upsertOfflineProject(
    opts.userId,
    {
      id: deviceId,
      name: opts.name,
      json: opts.json,
      updated_at: savedAt,
      share_token: null,
      is_shared: false,
      cachedAt: Date.now(),
    },
    { keepPreviousSharedFlag: deviceId > 0 }
  );
  await enqueueOfflineProjectSave({
    userId: opts.userId,
    deviceId,
    serverId: deviceId > 0 ? deviceId : null,
    name: opts.name,
    json: opts.json,
    savedAt,
    baseUpdatedAt: opts.baseUpdatedAt,
  });
  return deviceId;
}

let flushing: Promise<void> | null = null;

export function flushOfflineProjectOutbox(): Promise<void> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return Promise.resolve();
  }
  if (flushing) return flushing;
  flushing = replayAll().finally(() => {
    flushing = null;
  });
  return flushing;
}

async function replayAll(): Promise<void> {
  const userId = readOfflineUser()?.id ?? readPersistedSupabaseUser()?.id ?? null;
  if (!userId) return;
  const items = await listOfflineProjectSaves(userId);
  for (const item of items) {
    const result = await replayOutboxItem(item, {
      get: projectApi.get,
      update: projectApi.update,
      create: projectApi.create,
    });
    if (result === "wait") return;
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("choreocore:offline-outbox-flushed"));
  }
}

export async function replayOutboxItem(
  item: OfflineOutboxItem,
  deps: ReplayDeps
): Promise<ReplayResult> {
  try {
    if (item.serverId != null && item.serverId > 0) {
      const latest = await deps.get(item.serverId);
      const decision = decideOutboxReplay(
        item,
        latest.fromDeviceCache
          ? "device"
          : { updatedAt: latest.updated_at }
      );
      if (decision !== "uploaded") return decision;
      const row = await deps.update(item.serverId, item.name, item.json);
      await removeOfflineProjectSave(item.userId, item.deviceId);
      notifyUploaded({
        fromDeviceId: item.deviceId,
        serverId: row.id,
        updatedAt: row.updated_at,
        shareToken: row.share_token ?? null,
      });
      return "uploaded";
    }

    const row = await deps.create(item.name, item.json);
    await removeOfflineProjectSave(item.userId, item.deviceId);
    if (item.deviceId < 0) await removeOfflineProject(item.userId, item.deviceId);
    notifyUploaded({
      fromDeviceId: item.deviceId,
      serverId: row.id,
      updatedAt: row.updated_at,
      shareToken: row.share_token ?? null,
    });
    return "created";
  } catch (error) {
    if (isOfflineFailure(error)) return "wait";
    return "skipped";
  }
}

function notifyUploaded(detail: OfflineProjectUploadedDetail): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(OFFLINE_PROJECT_UPLOADED_EVENT, { detail })
  );
}

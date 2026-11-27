import { beforeEach, describe, expect, it } from "vitest";
import { decideOutboxReplay, replayOutboxItem } from "./flushOfflineProjectOutbox";
import { clearOfflineProjectCacheForTests, getOfflineProject } from "./offlineProjectCache";
import {
  clearOfflineProjectOutboxForTests,
  enqueueOfflineProjectSave,
  listOfflineProjectSaves,
  type OfflineOutboxItem,
} from "./offlineProjectOutbox";
import { parkProjectOnThisComputer } from "./flushOfflineProjectOutbox";

const userId = "user-1";

function item(partial: Partial<OfflineOutboxItem> = {}): OfflineOutboxItem {
  return {
    key: `${userId}:9`,
    userId,
    deviceId: 9,
    serverId: 9,
    name: "サビ",
    json: { pieceTitle: "サビ" },
    savedAt: "2026-11-27T10:00:00.000Z",
    baseUpdatedAt: "2026-11-27T09:00:00.000Z",
    ...partial,
  };
}

beforeEach(async () => {
  await clearOfflineProjectOutboxForTests();
  await clearOfflineProjectCacheForTests();
});

describe("decideOutboxReplay", () => {
  it("does not overwrite a newer cloud copy", () => {
    expect(
      decideOutboxReplay(item(), { updatedAt: "2026-11-27T12:00:00.000Z" })
    ).toBe("skipped");
  });

  it("uploads when the cloud copy is the one we last saw", () => {
    expect(
      decideOutboxReplay(item(), { updatedAt: "2026-11-27T09:00:00.000Z" })
    ).toBe("uploaded");
  });

  it("waits while the read is still the copy on this computer", () => {
    expect(decideOutboxReplay(item(), "device")).toBe("wait");
  });
});

describe("offline project outbox", () => {
  it("keeps the newest save for a project and replays it to the cloud", async () => {
    await enqueueOfflineProjectSave(item({ name: "古い" }));
    await enqueueOfflineProjectSave(item({ name: "新しい" }));
    const pending = await listOfflineProjectSaves(userId);
    expect(pending).toHaveLength(1);
    expect(pending[0]?.name).toBe("新しい");

    const updated: unknown[] = [];
    const result = await replayOutboxItem(pending[0]!, {
      get: async () => ({
        id: 9,
        name: "サビ",
        json: {},
        updated_at: "2026-11-27T09:00:00.000Z",
        share_token: null,
      }),
      update: async (id, name, json) => {
        updated.push({ id, name, json });
        return {
          id,
          name,
          updated_at: "2026-11-27T10:05:00.000Z",
          share_token: "tok",
          cueCount: 0,
          dancerCount: 0,
          previewDancers: [],
        };
      },
      create: async () => {
        throw new Error("create should not run");
      },
    });
    expect(result).toBe("uploaded");
    expect(updated).toEqual([
      { id: 9, name: "新しい", json: { pieceTitle: "サビ" } },
    ]);
    expect(await listOfflineProjectSaves(userId)).toEqual([]);
  });

  it("parks a new project on this computer until it can be created in the cloud", async () => {
    const deviceId = await parkProjectOnThisComputer({
      userId,
      serverId: null,
      name: "新規",
      json: { pieceTitle: "新規" },
      baseUpdatedAt: null,
    });
    expect(deviceId).toBeLessThan(0);
    expect((await getOfflineProject(userId, deviceId))?.name).toBe("新規");
    const created: number[] = [];
    const result = await replayOutboxItem(
      (await listOfflineProjectSaves(userId))[0]!,
      {
        get: async () => {
          throw new Error("get should not run");
        },
        update: async () => {
          throw new Error("update should not run");
        },
        create: async (name) => {
          created.push(1);
          return {
            id: 20,
            name,
            updated_at: "2026-11-27T10:05:00.000Z",
            share_token: null,
            cueCount: 0,
            dancerCount: 0,
            previewDancers: [],
          };
        },
      }
    );
    expect(result).toBe("created");
    expect(created).toEqual([1]);
    expect(await getOfflineProject(userId, deviceId)).toBeNull();
  });
});

import { beforeEach, describe, expect, it } from "vitest";
import {
  clearOfflineProjectCacheForTests,
  getOfflineProject,
  mergeOfflineLibrary,
  readOfflineProjectLibrary,
  replaceOfflineProjectLibrary,
  snapshotToGetRow,
  snapshotToListItem,
  upsertOfflineProject,
  type OfflineProjectSnapshot,
} from "./offlineProjectCache";

function snap(
  id: number,
  cachedAt: number,
  name = `作品${id}`
): OfflineProjectSnapshot {
  return {
    id,
    name,
    json: {
      formations: [
        {
          id: "f1",
          dancers: [{ id: "d1", xPct: 10, yPct: 20, colorIndex: 1 }],
        },
      ],
      cues: [{ id: "c1", formationId: "f1", tStartSec: 0 }],
      activeFormationId: "f1",
    },
    updated_at: new Date(cachedAt).toISOString(),
    share_token: null,
    is_shared: false,
    cachedAt,
  };
}

beforeEach(async () => {
  await clearOfflineProjectCacheForTests();
});

describe("mergeOfflineLibrary", () => {
  it("drops projects the server no longer returns", () => {
    const merged = mergeOfflineLibrary(
      [snap(1, 10), snap(2, 10)],
      [snap(1, 20)],
      20
    );
    expect(merged.map((p) => p.id)).toEqual([1]);
  });

  it("keeps a project that is still waiting to upload", () => {
    const merged = mergeOfflineLibrary(
      [snap(4, 10, "未送信")],
      [snap(4, 50, "クラウドの古いコピー")],
      50,
      new Set([4])
    );
    expect(merged[0]?.name).toBe("未送信");
  });

  it("keeps a copy saved on this device after the list request started", () => {
    const merged = mergeOfflineLibrary(
      [snap(1, 50, "端末で新しい")],
      [snap(1, 20, "古い一覧")],
      20
    );
    expect(merged[0]?.name).toBe("端末で新しい");
    expect(merged[0]?.cachedAt).toBe(50);
  });
});

describe("offline project cache", () => {
  it("round-trips a library and opens one project as a device copy", async () => {
    await replaceOfflineProjectLibrary("user-1", [snap(7, 100, "サビ")], 100);
    await upsertOfflineProject("user-1", snap(8, 120, "Aメロ"));
    const list = await readOfflineProjectLibrary("user-1");
    expect(list.map((p) => p.name).sort()).toEqual(["Aメロ", "サビ"]);

    const row = snapshotToGetRow((await getOfflineProject("user-1", 7))!);
    expect(row.fromDeviceCache).toBe(true);
    expect(row.name).toBe("サビ");

    const summary = snapshotToListItem(list.find((p) => p.id === 7)!);
    expect(summary.cueCount).toBe(1);
    expect(summary.previewDancers.length).toBe(1);
  });

  it("does not leak another user's library", async () => {
    await replaceOfflineProjectLibrary("user-1", [snap(1, 10)], 10);
    await replaceOfflineProjectLibrary("user-2", [snap(2, 10)], 10);
    const mine = await readOfflineProjectLibrary("user-1");
    expect(mine.map((p) => p.id)).toEqual([1]);
  });
});

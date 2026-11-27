import { afterEach, describe, expect, it } from "vitest";
import {
  clearOfflineUser,
  isOfflineFailure,
  readOfflineUser,
  readPersistedSupabaseUser,
  rememberOfflineUser,
  shouldRestoreOfflineUser,
} from "./offlineSession";

afterEach(() => {
  clearOfflineUser();
  localStorage.clear();
});

describe("offline session", () => {
  it("remembers the last signed-in user and clears them on logout", () => {
    rememberOfflineUser({ id: "user-1", email: "a@example.com" });
    expect(readOfflineUser()).toEqual({ id: "user-1", email: "a@example.com" });
    clearOfflineUser();
    expect(readOfflineUser()).toBeNull();
  });

  it("reads a persisted Supabase session without refreshing the token", () => {
    localStorage.setItem(
      "sb-example-auth-token",
      JSON.stringify({
        access_token: "expired",
        refresh_token: "refresh",
        expires_at: 1,
        user: { id: "user-2", email: "b@example.com" },
      })
    );
    expect(readPersistedSupabaseUser()).toEqual({
      id: "user-2",
      email: "b@example.com",
    });
  });

  it("restores the device library only when there is no live session and the network failed", () => {
    rememberOfflineUser({ id: "user-1", email: "a@example.com" });
    expect(
      shouldRestoreOfflineUser({
        hasLiveSession: true,
        onLine: false,
        error: null,
      })
    ).toBe(false);
    expect(
      shouldRestoreOfflineUser({
        hasLiveSession: false,
        onLine: true,
        error: null,
      })
    ).toBe(false);
    expect(
      shouldRestoreOfflineUser({
        hasLiveSession: false,
        onLine: false,
        error: null,
      })
    ).toBe(true);
    expect(
      shouldRestoreOfflineUser({
        hasLiveSession: false,
        onLine: true,
        error: new TypeError("Failed to fetch"),
      })
    ).toBe(true);
  });

  it("does not treat a missing project as an offline failure", () => {
    expect(isOfflineFailure(new Error("作品が見つかりません"))).toBe(false);
    expect(isOfflineFailure(new TypeError("Failed to fetch"))).toBe(true);
    expect(isOfflineFailure(new Error("offline-session-timeout"))).toBe(true);
  });
});

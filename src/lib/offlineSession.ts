import type { Me } from "../types/authMe";

const OFFLINE_USER_KEY = "choreocore-offline-user-v1";

export type OfflineUserProfile = {
  id: string;
  email: string;
};

/**
 * ネットが切れても、この端末で最後にログインしていた人の保存データを開けるようにする。
 * 明示的なログアウトでは消す。トークン更新がネット不足で失敗しただけでは消さない。
 */
export function rememberOfflineUser(profile: OfflineUserProfile): void {
  if (!profile.id) return;
  try {
    localStorage.setItem(
      OFFLINE_USER_KEY,
      JSON.stringify({ id: profile.id, email: profile.email ?? "" })
    );
  } catch {
    /* 容量不足でも本線のログインは続ける */
  }
}

export function readOfflineUser(): OfflineUserProfile | null {
  try {
    const raw = localStorage.getItem(OFFLINE_USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { id?: unknown; email?: unknown };
    if (typeof parsed.id !== "string" || !parsed.id) return null;
    return {
      id: parsed.id,
      email: typeof parsed.email === "string" ? parsed.email : "",
    };
  } catch {
    return null;
  }
}

export function clearOfflineUser(): void {
  try {
    localStorage.removeItem(OFFLINE_USER_KEY);
  } catch {
    /* ignore */
  }
}

export function meFromOfflineProfile(profile: OfflineUserProfile): Me {
  return {
    user: { id: profile.id, email: profile.email },
    adminOrganizations: [],
    memberOrganizations: [],
  };
}

function errorText(error: unknown): string {
  if (error == null) return "";
  if (typeof error === "string") return error;
  if (error instanceof Error) return `${error.name} ${error.message}`;
  if (typeof error === "object") {
    const o = error as { name?: unknown; message?: unknown; details?: unknown };
    return [o.name, o.message, o.details].filter((v) => typeof v === "string").join(" ");
  }
  return "";
}

/** 通信できないときの失敗。権限エラーや「作品がない」は含めない。 */
export function isOfflineFailure(error: unknown): boolean {
  const text = errorText(error);
  if (!text) return false;
  return /failed to fetch|networkerror|network request failed|load failed|offline-session-timeout|authretryablefetcherror|fetcherror|err_internet_disconnected|err_network|econnrefused|enotfound/i.test(
    text
  );
}

/**
 * ライブセッションが無いとき、この端末の保存データを出してよいか。
 * オンラインでセッションが本当に無い（ログアウト済み）ときは出さない。
 */
export function shouldRestoreOfflineUser(opts: {
  hasLiveSession: boolean;
  onLine: boolean;
  error: unknown;
}): boolean {
  if (opts.hasLiveSession) return false;
  if (!readOfflineUser() && !readPersistedSupabaseUser()) return false;
  if (!opts.onLine) return true;
  return isOfflineFailure(opts.error);
}

/**
 * Supabase が localStorage に置いたセッションからユーザーだけ読む。
 * 期限切れでも、更新リクエストを待たずにオフライン表示を始められる。
 */
export function readPersistedSupabaseUser(): OfflineUserProfile | null {
  try {
    if (typeof localStorage === "undefined") return null;
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !/^sb-.+-auth-token$/.test(key)) continue;
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as {
        user?: { id?: unknown; email?: unknown };
        currentSession?: { user?: { id?: unknown; email?: unknown } };
      };
      const user = parsed.user ?? parsed.currentSession?.user;
      if (typeof user?.id !== "string" || !user.id) continue;
      return {
        id: user.id,
        email: typeof user.email === "string" ? user.email : "",
      };
    }
  } catch {
    return null;
  }
  return null;
}

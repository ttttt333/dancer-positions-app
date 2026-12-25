export type AppLocale = "ja" | "en" | "ko" | "zh" | "es" | "fr" | "de" | "pt";

export const APP_LOCALES: readonly AppLocale[] = [
  "ja",
  "en",
  "ko",
  "zh",
  "es",
  "fr",
  "de",
  "pt",
] as const;

export const LOCALE_STORAGE_KEY = "choreogrid_locale";

export function isAppLocale(v: string | null | undefined): v is AppLocale {
  return (
    v === "ja" ||
    v === "en" ||
    v === "ko" ||
    v === "zh" ||
    v === "es" ||
    v === "fr" ||
    v === "de" ||
    v === "pt"
  );
}

/**
 * 初回訪問時（保存済みの言語設定が無いとき）に、ブラウザの言語設定から
 * 表示言語を決める。対応言語が含まれていれば最初のものを、含まれて
 * いなければ英語にする。言語情報が取れない場合は日本語。
 */
export function detectAppLocale(
  languages: readonly string[] | null | undefined
): AppLocale {
  if (!languages || languages.length === 0) return "ja";
  for (const language of languages) {
    const primary = language.toLowerCase().split("-")[0];
    if (isAppLocale(primary)) return primary;
  }
  return "en";
}

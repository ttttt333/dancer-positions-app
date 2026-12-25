import { describe, expect, it } from "vitest";
import { detectAppLocale } from "./types";

describe("detectAppLocale", () => {
  it("matches the browser language to a supported locale", () => {
    expect(detectAppLocale(["ja-JP", "en"])).toBe("ja");
    expect(detectAppLocale(["en-US"])).toBe("en");
    expect(detectAppLocale(["ko-KR"])).toBe("ko");
    expect(detectAppLocale(["zh-TW"])).toBe("zh");
    expect(detectAppLocale(["pt-BR", "en"])).toBe("pt");
    expect(detectAppLocale(["es-419"])).toBe("es");
  });

  it("skips unsupported languages and falls back to English", () => {
    expect(detectAppLocale(["it-IT", "fr-FR"])).toBe("fr");
    expect(detectAppLocale(["it-IT"])).toBe("en");
  });

  it("falls back to Japanese when no language info is available", () => {
    expect(detectAppLocale([])).toBe("ja");
    expect(detectAppLocale(undefined)).toBe("ja");
    expect(detectAppLocale(null)).toBe("ja");
  });
});

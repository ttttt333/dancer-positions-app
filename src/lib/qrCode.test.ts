import { describe, expect, it } from "vitest";
import { encodeQrMatrix } from "./qrCode";

describe("encodeQrMatrix", () => {
  it("encodes a short string as version 1 (21x21)", () => {
    const qr = encodeQrMatrix("HELLO");
    expect(qr?.version).toBe(1);
    expect(qr?.size).toBe(21);
    // 位置検出パターンの外枠と中心
    expect(qr?.modules[0][0]).toBe(true);
    expect(qr?.modules[0][6]).toBe(true);
    expect(qr?.modules[1][1]).toBe(false);
    expect(qr?.modules[3][3]).toBe(true);
    // 常に暗いモジュール
    expect(qr?.modules[21 - 8][8]).toBe(true);
  });

  it("grows the version with URL length", () => {
    const view = encodeQrMatrix(
      "https://dancer-positions-app.vercel.app/view/abc123"
    );
    expect(view?.version).toBe(4);
    const join = encodeQrMatrix(
      `https://dancer-positions-app.vercel.app/join/${"aB3-_xY9".repeat(8)}`
    );
    expect(join?.version).toBe(7);
    expect(join?.size).toBe(45);
  });

  it("is deterministic for the same input", () => {
    const a = encodeQrMatrix("https://example.com/formation");
    const b = encodeQrMatrix("https://example.com/formation");
    expect(a).toEqual(b);
  });

  it("returns null for empty or over-capacity input", () => {
    expect(encodeQrMatrix("")).toBeNull();
    expect(encodeQrMatrix("x".repeat(214))).toBeNull();
    expect(encodeQrMatrix("x".repeat(213))?.version).toBe(10);
  });
});

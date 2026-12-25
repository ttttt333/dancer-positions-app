import { describe, expect, it } from "vitest";
import { placeLongPressHint } from "./longPressHint";

describe("placeLongPressHint", () => {
  it("通常は指の上にラベルを出す", () => {
    const p = placeLongPressHint(180, 400, 360);
    expect(p.labelSide).toBe("above");
    expect(p.labelX).toBe(180);
    expect(p.ringX).toBe(180);
    expect(p.ringY).toBe(400);
  });

  it("画面上端に近いときは下に出す", () => {
    expect(placeLongPressHint(180, 40, 360).labelSide).toBe("below");
  });

  it("スマホ幅でもラベルが左右にはみ出さない", () => {
    expect(placeLongPressHint(8, 400, 320).labelX).toBe(92);
    expect(placeLongPressHint(312, 400, 320).labelX).toBe(228);
    expect(placeLongPressHint(8, 400, 320).ringX).toBe(28);
    expect(placeLongPressHint(312, 400, 320).ringX).toBe(292);
  });

  it("極端に狭い幅でも中央に収まる", () => {
    expect(placeLongPressHint(10, 400, 120).labelX).toBe(60);
  });
});

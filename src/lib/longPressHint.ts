/**
 * 長押し予告表示の配置計算。
 * 指の位置にリングを出し、ラベルは指で隠れないよう上（画面上端に近いときは下）へ置く。
 * スマホ幅（320px〜）でもラベルが画面外へはみ出さないよう横位置を丸める。
 */
export type LongPressHintPlacement = {
  /** リング中心（画面座標） */
  ringX: number;
  ringY: number;
  /** ラベル中心 x（画面端で丸めた値） */
  labelX: number;
  /** ラベルをリングの上に出すか下に出すか */
  labelSide: "above" | "below";
};

/** ラベル想定の半幅＋余白。これ以上端へ寄せない */
export const LONG_PRESS_HINT_LABEL_HALF_PX = 92;
/** ラベル＋リングが上端に収まる目安の高さ */
export const LONG_PRESS_HINT_ABOVE_MIN_Y = 84;

export function placeLongPressHint(
  clientX: number,
  clientY: number,
  viewportWidth: number
): LongPressHintPlacement {
  const width = Number.isFinite(viewportWidth) && viewportWidth > 0 ? viewportWidth : 360;
  const half = Math.min(LONG_PRESS_HINT_LABEL_HALF_PX, width / 2);
  const labelX = Math.max(half, Math.min(width - half, clientX));
  const ringHalf = Math.min(28, width / 2);
  return {
    ringX: Math.max(ringHalf, Math.min(width - ringHalf, clientX)),
    ringY: clientY,
    labelX,
    labelSide: clientY >= LONG_PRESS_HINT_ABOVE_MIN_Y ? "above" : "below",
  };
}

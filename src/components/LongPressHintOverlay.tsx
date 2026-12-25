import { useI18n } from "../i18n/I18nContext";
import { placeLongPressHint } from "../lib/longPressHint";
import { useLongPressHintStore } from "../store/longPressHintStore";

/**
 * 長押し予告表示。
 * 押してから少し（CSS 側で 150ms 遅延）経つと、指の周りに進むリングと
 * 「そのまま押すと〜」のラベルが出る。短いタップでは出ないので邪魔にならない。
 * 成立・キャンセル・指を離すと呼び出し側が消す。
 */
export function LongPressHintOverlay() {
  const hint = useLongPressHintStore((s) => s.hint);
  const { t } = useI18n();
  if (!hint) return null;

  const viewportWidth =
    typeof window !== "undefined" ? window.innerWidth : 360;
  const place = placeLongPressHint(hint.clientX, hint.clientY, viewportWidth);
  const labelTransform =
    place.labelSide === "above"
      ? "translate(-50%, calc(-100% - 40px))"
      : "translate(-50%, 40px)";

  return (
    <div className="long-press-hint" aria-hidden="true">
      <span
        key={hint.id}
        className="long-press-hint__ring"
        style={{
          left: place.ringX,
          top: place.ringY,
          animationDuration: `${hint.durationMs}ms`,
        }}
      />
      <span
        key={`label-${hint.id}`}
        className="long-press-hint__label"
        style={{
          left: place.labelX,
          top: place.ringY,
          transform: labelTransform,
        }}
      >
        {t(hint.labelKey)}
      </span>
    </div>
  );
}

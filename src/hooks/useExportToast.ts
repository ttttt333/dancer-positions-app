import { useCallback, useEffect, useRef, useState } from "react";

export type ExportToastKind = "success" | "error" | "info";

export type ExportToastPayload = {
  kind: ExportToastKind;
  title: string;
  description?: string;
  /** 「元に戻す」等のワンタップ操作。押すとトーストは閉じる */
  action?: { label: string; onAction: () => void };
  /** 表示時間。未指定なら action 付きは長め（6秒）、通常は既定値 */
  durationMs?: number;
};

const DEFAULT_DURATION_MS = 3200;

export function useExportToast(durationMs = DEFAULT_DURATION_MS) {
  const [toast, setToast] = useState<ExportToastPayload | null>(null);
  const timerRef = useRef<number | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current != null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const dismiss = useCallback(() => {
    clearTimer();
    setToast(null);
  }, [clearTimer]);

  const showToast = useCallback(
    (payload: ExportToastPayload) => {
      clearTimer();
      setToast(payload);
      timerRef.current = window.setTimeout(
        () => {
          setToast(null);
          timerRef.current = null;
        },
        payload.durationMs ?? (payload.action ? 6000 : durationMs)
      );
    },
    [clearTimer, durationMs]
  );

  useEffect(() => () => clearTimer(), [clearTimer]);

  return { toast, showToast, dismiss };
}

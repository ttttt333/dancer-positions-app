import { create } from "zustand";

export type LongPressHint = {
  /** 連続ジェスチャで古い非表示が新しい表示を消さないための識別子 */
  id: number;
  clientX: number;
  clientY: number;
  /** i18n キー（例: longPress.menuHint） */
  labelKey: string;
  /** 長押しが成立するまでの時間。リングの進み具合に使う */
  durationMs: number;
};

type LongPressHintState = {
  hint: LongPressHint | null;
  show: (hint: Omit<LongPressHint, "id">) => void;
  hide: () => void;
};

let nextId = 1;
let autoHideTimer: number | null = null;

export const useLongPressHintStore = create<LongPressHintState>((set, get) => ({
  hint: null,
  show: (hint) => {
    if (autoHideTimer != null) window.clearTimeout(autoHideTimer);
    const id = nextId++;
    set({ hint: { ...hint, id } });
    // 呼び出し側が消し忘れても残らない安全弁（成立直後に自動で消える）
    autoHideTimer = window.setTimeout(() => {
      autoHideTimer = null;
      if (get().hint?.id === id) set({ hint: null });
    }, hint.durationMs + 120);
  },
  hide: () => {
    if (autoHideTimer != null) {
      window.clearTimeout(autoHideTimer);
      autoHideTimer = null;
    }
    if (get().hint != null) set({ hint: null });
  },
}));

/** フック外・イベントハンドラ内から長押し予告を出す */
export function showLongPressHint(hint: Omit<LongPressHint, "id">): void {
  useLongPressHintStore.getState().show(hint);
}

export function hideLongPressHint(): void {
  useLongPressHintStore.getState().hide();
}

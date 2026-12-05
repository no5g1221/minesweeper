import type { InputMode, ZoomMode } from '../types/game';

/**
 * 下部操作ドックコンポーネントの Props
 */
export type BottomDockProps = {
  /** 現在のタップ操作モード（掘る / 旗） */
  inputMode: InputMode;
  /** 操作モード切り替え時のコールバック */
  onInputModeChange: (mode: InputMode) => void;
  /** 現在の盤面ズームモード */
  zoomMode: ZoomMode;
  /** ズーム切り替えボタン押下時のコールバック */
  onToggleZoom: () => void;
  /** 効果音が有効かどうか */
  soundEnabled: boolean;
  /** 効果音 ON/OFF 切り替え時のコールバック */
  onToggleSound: () => void;
  /** ヒント解析ボタン押下時のコールバック */
  onRequestHint: () => void;
  /** 現在ヒントがアクティブ表示中かどうか */
  hintActive: boolean;
  /** ヒント解析ボタンを無効化するかどうか（未開始・終了後など） */
  hintDisabled?: boolean;
};

/**
 * 親指での片手操作を最優先した下部固定コントロールバー
 */
export function BottomDock({
  inputMode,
  onInputModeChange,
  zoomMode,
  onToggleZoom,
  soundEnabled,
  onToggleSound,
  onRequestHint,
  hintActive,
  hintDisabled = false,
}: BottomDockProps) {
  const isDig = inputMode === 'dig';
  const isFlag = inputMode === 'flag';
  const isLargeZoom = zoomMode === 'large';

  return (
    <footer className="shrink-0 bg-slate-900/95 border-t border-slate-800/80 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-sm">
      <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-1.5">
        {/* 左〜中央メイン: 掘る / 旗 切替セグメントトグル */}
        <div
          role="group"
          aria-label="操作モード切り替え"
          className="flex min-w-0 flex-1 items-center gap-1 rounded-xl border border-slate-800 bg-slate-950/80 p-1"
        >
          <button
            type="button"
            onClick={() => onInputModeChange('dig')}
            aria-pressed={isDig}
            className={`flex min-h-[48px] min-w-[44px] flex-1 touch-manipulation items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-2 text-sm font-bold transition-all active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 cursor-pointer ${
              isDig
                ? 'border-sky-400 bg-sky-500 text-slate-950 shadow-md shadow-sky-500/25'
                : 'border-transparent text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
            }`}
          >
            {/* スコップ（掘る）アイコン SVG */}
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.2}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-4 w-4 shrink-0"
            >
              <path d="m14 10-9.5 9.5a1.5 1.5 0 0 1-2.1-2.1L11.9 7.9" />
              <path d="M12.5 5.5 17 10l4-2-5-5-3.5 2.5Z" />
            </svg>
            <span>掘る</span>
          </button>

          <button
            type="button"
            onClick={() => onInputModeChange('flag')}
            aria-pressed={isFlag}
            className={`flex min-h-[48px] min-w-[44px] flex-1 touch-manipulation items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-2 text-sm font-bold transition-all active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 cursor-pointer ${
              isFlag
                ? 'border-amber-400 bg-amber-500 text-slate-950 shadow-md shadow-amber-500/25'
                : 'border-transparent text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
            }`}
          >
            {/* 旗アイコン SVG */}
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.2}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-4 w-4 shrink-0"
            >
              <path d="M5 21V4" />
              <path
                d="M5 4h11l-2.5 4L16 12H5"
                fill={isFlag ? 'currentColor' : 'none'}
                fillOpacity={isFlag ? 0.35 : 0}
              />
            </svg>
            <span>旗</span>
          </button>
        </div>

        {/* 右側補助アクション群 */}
        <div className="flex shrink-0 items-center gap-1.5">
          {/* ヒントボタン */}
          <button
            type="button"
            disabled={hintDisabled}
            onClick={onRequestHint}
            aria-pressed={hintActive}
            aria-label="定石ヒントを解析"
            className={`flex min-h-[48px] min-w-[48px] touch-manipulation items-center justify-center gap-1 whitespace-nowrap rounded-xl border px-2.5 text-xs font-bold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              hintDisabled
                ? 'border-slate-800 bg-slate-900/70 text-slate-500 opacity-50 cursor-not-allowed'
                : hintActive
                  ? 'border-amber-400/80 bg-amber-500/20 text-amber-200 shadow-[0_0_14px_rgba(251,191,36,0.3)] active:scale-95 cursor-pointer'
                  : 'border-slate-700/80 bg-slate-800/90 text-slate-100 hover:bg-slate-800 active:scale-95 cursor-pointer'
            }`}
          >
            {/* 電球アイコン SVG */}
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-4 w-4 shrink-0"
            >
              <path d="M9 18h6" />
              <path d="M10 22h4" />
              <path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A6 6 0 1 0 7.5 11.5c.76.76 1.23 1.52 1.41 2.5" />
            </svg>
            <span>ヒント</span>
          </button>

          {/* ズーム切替ボタン */}
          <button
            type="button"
            onClick={onToggleZoom}
            aria-pressed={isLargeZoom}
            aria-label={isLargeZoom ? 'ズーム: 拡大表示中（全体表示に切替）' : 'ズーム: 全体表示中（拡大表示に切替）'}
            className={`flex min-h-[48px] min-w-[48px] touch-manipulation flex-col items-center justify-center gap-0.5 rounded-xl border px-1.5 transition-all active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 cursor-pointer ${
              isLargeZoom
                ? 'border-sky-400/70 bg-sky-500/20 text-sky-200'
                : 'border-slate-700/80 bg-slate-800/90 text-slate-200 hover:bg-slate-800'
            }`}
          >
            {isLargeZoom ? (
              /* 拡大モード時: 縮小（全体フィット）へ切り替え可能な虫眼鏡(-) SVG */
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-4 w-4"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m21 21-4.3-4.3" />
                <path d="M8 11h6" />
              </svg>
            ) : (
              /* 全体モード時: 拡大可能な虫眼鏡(+) SVG */
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-4 w-4"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m21 21-4.3-4.3" />
                <path d="M11 8v6" />
                <path d="M8 11h6" />
              </svg>
            )}
            <span className="text-[10px] font-semibold leading-none">
              {isLargeZoom ? '拡大' : '全体'}
            </span>
          </button>

          {/* 音 ON/OFF ボタン */}
          <button
            type="button"
            onClick={onToggleSound}
            aria-pressed={soundEnabled}
            aria-label={soundEnabled ? '効果音: オン（クリックでオフ）' : '効果音: オフ（クリックでオン）'}
            className={`flex min-h-[48px] min-w-[48px] touch-manipulation flex-col items-center justify-center gap-0.5 rounded-xl border px-1.5 transition-all active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 cursor-pointer ${
              soundEnabled
                ? 'border-slate-700/80 bg-slate-800/90 text-slate-100 hover:bg-slate-800'
                : 'border-slate-800 bg-slate-900/90 text-slate-400 hover:bg-slate-800/80'
            }`}
          >
            {soundEnabled ? (
              /* スピーカー ON SVG */
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-4 w-4"
              >
                <path d="M11 5 6 9H2v6h4l5 4V5Z" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              </svg>
            ) : (
              /* スピーカー OFF SVG */
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-4 w-4"
              >
                <path d="M11 5 6 9H2v6h4l5 4V5Z" />
                <path d="m22 9-6 6" />
                <path d="m16 9 6 6" />
              </svg>
            )}
            <span className="text-[10px] font-semibold leading-none">
              {soundEnabled ? '音ON' : '消音'}
            </span>
          </button>
        </div>
      </div>
    </footer>
  );
}

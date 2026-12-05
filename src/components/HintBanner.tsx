import { useEffect, useState } from 'react';
import type { HintResult } from '../types/game';

/**
 * ヒントバナーコンポーネントの Props
 */
export type HintBannerProps = {
  /** 現在表示中の定石ヒント（非表示時は null） */
  hint: HintResult | null;
  /** ヒントカードを閉じるコールバック */
  onDismiss: () => void;
};

/**
 * ヒント種別に応じたアクセントカラー・枠線・バッジを返す
 */
function getHintVisualStyle(hint: HintResult): {
  cardClass: string;
  badgeClass: string;
  badgeLabel: string;
} {
  if (hint.targetAction === 'safe') {
    return {
      cardClass: 'border-emerald-500/60 shadow-emerald-950/50',
      badgeClass: 'border-emerald-500/40 bg-emerald-500/20 text-emerald-300',
      badgeLabel: '安全',
    };
  }

  if (hint.targetAction === 'mine') {
    return {
      cardClass: 'border-amber-500/60 shadow-amber-950/50',
      badgeClass: 'border-amber-500/40 bg-amber-500/20 text-amber-300',
      badgeLabel: '地雷',
    };
  }

  if (hint.type === 'contradiction') {
    return {
      cardClass: 'border-rose-500/60 shadow-rose-950/50',
      badgeClass: 'border-rose-500/40 bg-rose-500/20 text-rose-300',
      badgeLabel: '矛盾',
    };
  }

  if (hint.type === 'flag_mismatch') {
    return {
      cardClass: 'border-rose-500/60 shadow-rose-950/50',
      badgeClass: 'border-rose-500/40 bg-rose-500/20 text-rose-300',
      badgeLabel: '誤旗',
    };
  }

  return {
    cardClass: 'border-slate-600/70 shadow-slate-950/60',
    badgeClass: 'border-slate-600/60 bg-slate-700/50 text-slate-200',
    badgeLabel: '二択',
  };
}

/**
 * 盤面レイアウトをガタつかせずに上部へ重ねて表示するフローティングヒントカード
 */
export function HintBanner({ hint, onDismiss }: HintBannerProps) {
  // 閉じるトランジション中も直前の内容を描画し続けるための保持ステート
  const [renderedHint, setRenderedHint] = useState<HintResult | null>(hint);

  useEffect(() => {
    if (hint !== null) {
      setRenderedHint(hint);
    }
  }, [hint]);

  const isVisible = hint !== null;
  const active = hint ?? renderedHint;

  if (active === null) {
    return null;
  }

  const { cardClass, badgeClass, badgeLabel } = getHintVisualStyle(active);

  return (
    <div
      aria-hidden={!isVisible}
      className={`pointer-events-none absolute inset-x-0 top-2 z-20 px-3 transition-all duration-200 ease-out ${
        isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-2'
      }`}
    >
      <div
        role="status"
        aria-live="polite"
        className={`mx-auto w-full max-w-2xl rounded-xl border bg-slate-900/95 backdrop-blur-md shadow-xl px-3 py-2 flex items-start gap-2 ${
          isVisible ? 'pointer-events-auto' : 'pointer-events-none'
        } ${cardClass}`}
      >
        <div className="min-w-0 flex-1 py-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex shrink-0 items-center rounded-md border px-1.5 py-0.5 text-[11px] font-bold leading-none ${badgeClass}`}
            >
              {badgeLabel}
            </span>
            <h2 className="text-sm font-bold text-slate-100 leading-snug">
              {active.title}
            </h2>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-300 line-clamp-2">
            {active.explanation}
          </p>
        </div>

        <button
          type="button"
          tabIndex={isVisible ? 0 : -1}
          onClick={onDismiss}
          aria-label="ヒントを閉じる"
          className="flex min-h-[44px] min-w-[44px] shrink-0 touch-manipulation items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-slate-800 hover:text-slate-100 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 cursor-pointer"
        >
          {/* 閉じる（×）アイコン SVG */}
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-5 w-5"
          >
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </svg>
        </button>
      </div>
    </div>
  );
}

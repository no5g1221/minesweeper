import type { ChangeEvent } from 'react';
import { DIFFICULTIES, type DifficultyKey, type GameStatus } from '../types/game';

/**
 * 上部 HUD コンポーネントの Props
 */
export type HeaderHUDProps = {
  /** 現在選択中の難易度 */
  difficulty: DifficultyKey;
  /** 難易度変更時のコールバック */
  onDifficultyChange: (difficulty: DifficultyKey) => void;
  /** 残り地雷数（総地雷数 - 旗数） */
  remainingMines: number;
  /** 経過秒数 */
  elapsedSec: number;
  /** ゲーム進行状態 */
  status: GameStatus;
  /** リセットボタン押下時のコールバック */
  onReset: () => void;
  /** 統計・設定モーダルを開くコールバック */
  onOpenStats: () => void;
};

/**
 * 経過秒数を 3 桁ゼロ埋め文字列（最大 999）へ整形する
 */
function formatElapsedSec(seconds: number): string {
  const clamped = Math.min(999, Math.max(0, Math.floor(seconds)));
  return String(clamped).padStart(3, '0');
}

/**
 * 残り地雷数を 2 桁以上の視認しやすい文字列へ整形する
 */
function formatRemainingMines(mines: number): string {
  if (mines < 0) {
    return `-${String(Math.abs(mines)).padStart(2, '0')}`;
  }
  return String(mines).padStart(2, '0');
}

/**
 * 画面上部に固定表示する HUD（難易度選択・地雷数・経過時間・操作ボタン）
 */
export function HeaderHUD({
  difficulty,
  onDifficultyChange,
  remainingMines,
  elapsedSec,
  status,
  onReset,
  onOpenStats,
}: HeaderHUDProps) {
  const handleSelectChange = (event: ChangeEvent<HTMLSelectElement>) => {
    onDifficultyChange(event.target.value as DifficultyKey);
  };

  // ゲーム状態に応じた中央カウンタ枠のアクセントスタイル
  const statusAccentClass =
    status === 'won'
      ? 'border-emerald-500/50 bg-emerald-950/40 text-emerald-200'
      : status === 'lost'
        ? 'border-rose-500/50 bg-rose-950/40 text-rose-200'
        : 'border-slate-800 bg-slate-950/70 text-slate-100';

  const difficultyOptions = Object.values(DIFFICULTIES);

  return (
    <header className="shrink-0 bg-slate-900/95 border-b border-slate-800/80 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 backdrop-blur-sm">
      <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-1.5">
        {/* 左: 難易度セレクタ（視覚ピル＋透明ネイティブ select オーバーレイで表示崩れを完全防止） */}
        <div className="relative inline-flex h-11 min-w-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-800/90 pl-3 pr-2.5 text-sm font-semibold text-slate-100 transition-colors hover:bg-slate-800 focus-within:ring-2 focus-within:ring-sky-400">
          <span aria-hidden="true" className="pointer-events-none leading-none">
            {DIFFICULTIES[difficulty].label}
          </span>
          {/* カスタム下矢印 SVG */}
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            fill="currentColor"
            className="pointer-events-none h-4 w-4 shrink-0 text-slate-400"
          >
            <path
              fillRule="evenodd"
              d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.168l3.71-3.938a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z"
              clipRule="evenodd"
            />
          </svg>
          <select
            aria-label="難易度を選択"
            value={difficulty}
            onChange={handleSelectChange}
            className="absolute inset-0 h-full w-full cursor-pointer appearance-none opacity-0 touch-manipulation"
          >
            {difficultyOptions.map((item) => (
              <option key={item.key} value={item.key} className="bg-slate-900 text-slate-100">
                {item.label}
              </option>
            ))}
          </select>
        </div>

        {/* 中央: 残り地雷数 & 経過時間 */}
        <div
          className={`flex min-h-[44px] items-center gap-2.5 rounded-xl border px-2.5 py-1.5 transition-colors ${statusAccentClass}`}
        >
          <div className="flex items-center gap-1" aria-label={`残り地雷数 ${remainingMines}`}>
            <span aria-hidden="true" className="text-sm leading-none">
              🚩
            </span>
            <span className="font-mono text-sm font-bold tabular-nums tracking-tight">
              {formatRemainingMines(remainingMines)}
            </span>
          </div>

          <span aria-hidden="true" className="h-4 w-px bg-slate-700/80" />

          <div className="flex items-center gap-1" aria-label={`経過時間 ${elapsedSec} 秒`}>
            <span aria-hidden="true" className="text-sm leading-none">
              ⏱
            </span>
            <span className="font-mono text-sm font-bold tabular-nums tracking-tight">
              {formatElapsedSec(elapsedSec)}
            </span>
          </div>
        </div>

        {/* 右: リセット & 統計・設定ボタン */}
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onReset}
            aria-label="ゲームをリセット"
            className="flex min-h-[44px] min-w-[44px] touch-manipulation items-center justify-center rounded-xl border border-slate-700/80 bg-slate-800/90 text-slate-100 transition-all hover:bg-slate-800 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 cursor-pointer"
          >
            {/* リロードアイコン SVG */}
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
              <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
              <path d="M3 3v5h5" />
            </svg>
          </button>

          <button
            type="button"
            onClick={onOpenStats}
            aria-label="統計と設定を開く"
            className="flex min-h-[44px] min-w-[44px] touch-manipulation items-center justify-center rounded-xl border border-slate-700/80 bg-slate-800/90 text-slate-100 transition-all hover:bg-slate-800 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 cursor-pointer"
          >
            {/* 棒グラフアイコン SVG */}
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
              <path d="M4 20h16" />
              <path d="M7 20v-6" />
              <path d="M12 20V8" />
              <path d="M17 20v-9" />
            </svg>
          </button>
        </div>
      </div>
    </header>
  );
}

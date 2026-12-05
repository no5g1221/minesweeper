import { useEffect, useMemo, useRef, type CSSProperties } from 'react';
import type { CellState, GameStatus, HintResult, ZoomMode } from '../types/game';

/** 長押しで旗を立てるまでの静止判定時間（ミリ秒） */
const LONG_PRESS_DURATION_MS = 350;

/** スクロールとみなして長押しをキャンセルする移動しきい値（px） */
const LONG_PRESS_MOVE_THRESHOLD_PX = 10;

/**
 * BoardGrid コンポーネントのプロパティ
 */
export type BoardGridProps = {
  /** 盤面を表す 2 次元セル配列 */
  board: CellState[][];
  /** 盤面の表示ズームモード（全体フィット / 拡大固定幅） */
  zoomMode: ZoomMode;
  /** 現在表示中の定石ヒント（非表示時は null） */
  activeHint: HintResult | null;
  /** 現在のゲーム進行状態（敗北時の誤旗判別表示や終了判定に使用） */
  gameStatus?: GameStatus;
  /** 敗北時にすべての地雷と誤旗を表示するかどうか（未指定時は true） */
  revealAllMinesOnLoss?: boolean;
  /** 長押しで旗を切り替える機能が有効かどうか */
  longPressFlag?: boolean;
  /** 直近の操作で新たに開封されたセルキー集合（"row-col"） */
  recentlyRevealedKeys?: ReadonlySet<string>;
  /** セルがタップ／クリックされたときのコールバック */
  onCellClick?: (row: number, col: number) => void;
  /** 長押しで旗の切り替えが発火したときのコールバック */
  onLongPressFlag?: (row: number, col: number) => void;
  /** マウス右クリック操作されたときのコールバック */
  onCellContextMenu?: (row: number, col: number) => void;
};

/**
 * 周囲地雷数（1〜8）ごとのテキストカラークラス定義
 */
const NUMBER_COLOR_MAP: Record<number, string> = {
  1: 'text-sky-400',
  2: 'text-emerald-400',
  3: 'text-rose-400',
  4: 'text-indigo-400',
  5: 'text-amber-400',
  6: 'text-cyan-400',
  7: 'text-fuchsia-400',
  8: 'text-slate-300',
};

/**
 * 未開封マスのベーススタイルクラス（2 段階明るく立体的な浮き出し表現）
 */
const UNREVEALED_CELL_CLASS =
  'bg-slate-500 border-t-2 border-l-2 border-slate-300/70 border-b-2 border-r-2 border-slate-800 rounded-md';

/**
 * 開封済マスのベーススタイルクラス（未開拓マスとの境界を明確にするため暗く沈ませる）
 */
const REVEALED_CELL_CLASS = 'bg-slate-900 border border-slate-800/90 rounded-md';

/**
 * 旗アイコン（明るい未開拓マスの上でも埋もれない高コントラスト SVG）
 */
function FlagIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`drop-shadow-[0_1px_2px_rgba(2,6,23,0.9)] ${className ?? ''}`}
    >
      {/* 旗竿 */}
      <path
        d="M6 3v18"
        stroke="#f8fafc"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      {/* 台座 */}
      <path
        d="M4 21h5"
        stroke="#f8fafc"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      {/* 高彩度レッドの旗本体 */}
      <path
        d="M7 4.2l11.2 4.3c.6.23.6 1.07 0 1.3L7 14V4.2z"
        fill="#e11d48"
        stroke="#ffe4e6"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * 地雷アイコン（インライン SVG）
 */
function MineIcon({
  exploded,
  className,
}: {
  exploded?: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* 放射状のトゲ */}
      <path
        d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"
        stroke={exploded ? '#fff1f2' : '#94a3b8'}
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* 本体球 */}
      <circle
        cx="12"
        cy="12"
        r="5.5"
        fill={exploded ? '#be123c' : '#334155'}
        stroke={exploded ? '#ffe4e6' : '#cbd5e1'}
        strokeWidth="1.5"
      />
      {/* 光沢ハイライト */}
      <circle cx="10.2" cy="10.2" r="1.4" fill="#f8fafc" fillOpacity="0.85" />
    </svg>
  );
}

/**
 * 誤旗の上に重ねて表示する赤い × オーバーレイアイコン（インライン SVG）
 */
function WrongFlagOverlayIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M5 5l14 14M19 5L5 19"
        stroke="#fb7185"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * セルのスクリーンリーダー用ラベルを生成する
 */
function buildCellAriaLabel(
  cell: CellState,
  showAllMines: boolean,
): string {
  const pos = `${cell.row + 1}行${cell.col + 1}列`;
  const isRevealedForDisplay =
    cell.isRevealed &&
    (!cell.isMine || Boolean(cell.isExploded) || showAllMines);

  if (!isRevealedForDisplay) {
    if (cell.isFlagged) {
      return showAllMines && !cell.isMine ? `${pos} 誤った旗` : `${pos} 旗付き`;
    }
    return `${pos} 未開封`;
  }
  if (cell.isMine) {
    return cell.isExploded ? `${pos} 爆発した地雷` : `${pos} 地雷`;
  }
  if (cell.adjacentMines > 0) {
    return `${pos} 周囲地雷 ${cell.adjacentMines}`;
  }
  return `${pos} 空白`;
}

/**
 * マインスイーパーの盤面グリッドコンポーネント
 *
 * `fit` モードでは画面幅内に収まるようフィットし、
 * `large` モードでは 1 マス最小 44px 以上を確保して 2 軸スクロール可能にする。
 * `longPressFlag` 有効時は 350ms 静止長押しで旗を立て外しできる（10px 以上移動でキャンセル）。
 */
export function BoardGrid({
  board,
  zoomMode,
  activeHint,
  gameStatus,
  revealAllMinesOnLoss = true,
  longPressFlag = true,
  recentlyRevealedKeys,
  onCellClick,
  onLongPressFlag,
  onCellContextMenu,
}: BoardGridProps) {
  const rows = board.length;
  const cols = board[0]?.length ?? 0;

  // 長押しポインタ状態（タイマー・開始位置・直前ポインタ種別・クリック抑止）を保持する
  const longPressRef = useRef<{
    timerId: number | null;
    pointerId: number | null;
    startX: number;
    startY: number;
    suppressClickKey: string | null;
    lastPointerType: string;
  }>({
    timerId: null,
    pointerId: null,
    startX: 0,
    startY: 0,
    suppressClickKey: null,
    lastPointerType: 'mouse',
  });

  const clearLongPressTimer = () => {
    const state = longPressRef.current;
    if (state.timerId !== null) {
      window.clearTimeout(state.timerId);
      state.timerId = null;
    }
    state.pointerId = null;
  };

  useEffect(() => {
    return () => {
      if (longPressRef.current.timerId !== null) {
        window.clearTimeout(longPressRef.current.timerId);
      }
    };
  }, []);

  // ヒント座標の高速判定用 Set（"row-col" 形式）
  const { evidenceSet, targetSet } = useMemo(() => {
    const evidence = new Set<string>();
    const target = new Set<string>();

    if (activeHint) {
      for (const coord of activeHint.evidenceCells) {
        evidence.add(`${coord.row}-${coord.col}`);
      }
      for (const coord of activeHint.targetCells) {
        target.add(`${coord.row}-${coord.col}`);
      }
    }

    return { evidenceSet: evidence, targetSet: target };
  }, [activeHint]);

  if (rows === 0 || cols === 0) {
    return (
      <div className="flex-1 min-h-0 w-full flex items-center justify-center p-4 text-sm text-slate-400">
        盤面データがありません
      </div>
    );
  }

  const isLarge = zoomMode === 'large';
  const isLost = gameStatus === 'lost';
  const showAllMines = isLost && revealAllMinesOnLoss;
  const isEnded = gameStatus === 'won' || gameStatus === 'lost';

  // fit モード時は画面幅と縦横比の両方から 1 画面に収まる最大幅を算出、large 時は 48px（最小44px保証）
  const gridStyle: CSSProperties = isLarge
    ? {
        gridTemplateColumns: `repeat(${cols}, 48px)`,
      }
    : {
        gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
        width: `min(100%, ${cols * 52}px, calc((100dvh - 180px) * ${cols} / ${rows}))`,
      };

  return (
    <div className="flex-1 min-h-0 w-full overflow-auto touch-pan-x touch-pan-y touch-manipulation flex p-3">
      <div
        role="grid"
        aria-label="マインスイーパー盤面"
        style={gridStyle}
        className={`m-auto grid select-none touch-manipulation bg-slate-950/90 p-1.5 rounded-xl border border-slate-700/80 shadow-lg shadow-black/40 ${
          isLarge ? 'gap-1.5 w-max' : 'gap-1'
        }`}
      >
        {board.map((rowCells) =>
          rowCells.map((cell) => {
            const key = `${cell.row}-${cell.col}`;
            const isTarget = targetSet.has(key);
            const isEvidence = evidenceSet.has(key);
            // 敗北時かつネタバレ防止中（revealAllMinesOnLoss === false）は、爆発セル以外の地雷・誤旗×を隠す
            const isRevealedForDisplay =
              cell.isRevealed &&
              (!isLost || revealAllMinesOnLoss || !cell.isMine || Boolean(cell.isExploded));
            const isWrongFlag =
              showAllMines && !isRevealedForDisplay && cell.isFlagged && !cell.isMine;
            const isRecentlyRevealed = Boolean(recentlyRevealedKeys?.has(key));

            // マス状態およびヒント種別に応じた背景・枠線・強調クラスを排他的に決定
            let stateClass = UNREVEALED_CELL_CLASS;
            let hintRingClass = '';

            if (isTarget) {
              if (activeHint?.targetAction === 'mine') {
                stateClass =
                  'bg-amber-600/60 border-t-2 border-l-2 border-amber-200/80 border-b-2 border-r-2 border-amber-950 rounded-md active:scale-95 transition-transform duration-75';
                hintRingClass =
                  'ring-2 ring-amber-300 ring-inset shadow-[0_0_12px_rgba(251,191,36,0.6)] animate-pulse';
              } else {
                stateClass =
                  'bg-emerald-600/55 border-t-2 border-l-2 border-emerald-300/70 border-b-2 border-r-2 border-emerald-950 rounded-md active:scale-95 transition-transform duration-75';
                hintRingClass =
                  'ring-2 ring-emerald-300 ring-inset shadow-[0_0_12px_rgba(52,211,153,0.55)] animate-pulse';
              }
            } else if (isEvidence) {
              if (activeHint?.type === 'contradiction') {
                stateClass = 'bg-rose-950/90 border border-rose-500 rounded-md';
                hintRingClass =
                  'ring-2 ring-rose-500 ring-inset shadow-[0_0_12px_rgba(244,63,94,0.6)] animate-pulse';
              } else {
                stateClass = 'bg-sky-950/75 border border-sky-400/70 rounded-md';
                hintRingClass =
                  'ring-2 ring-sky-400 ring-inset shadow-[0_0_12px_rgba(56,189,248,0.55)]';
              }
            } else if (isRevealedForDisplay) {
              if (cell.isMine && cell.isExploded) {
                stateClass =
                  'bg-rose-600/85 border border-rose-400 rounded-md shadow-inner shadow-rose-950/60';
              } else {
                stateClass = REVEALED_CELL_CLASS;
              }
            } else if (isWrongFlag) {
              stateClass =
                'bg-rose-950/70 border border-rose-500/80 rounded-md';
            } else {
              stateClass = `${UNREVEALED_CELL_CLASS} hover:bg-slate-400/90 active:bg-slate-500 active:scale-95 transition-transform duration-75`;
            }

            const numberColor =
              NUMBER_COLOR_MAP[cell.adjacentMines] ?? 'text-slate-300';

            return (
              <button
                key={key}
                type="button"
                aria-label={buildCellAriaLabel(cell, showAllMines)}
                onPointerDown={(e) => {
                  longPressRef.current.lastPointerType = e.pointerType;
                  if (
                    !longPressFlag ||
                    isEnded ||
                    cell.isRevealed ||
                    e.button !== 0 ||
                    e.pointerType === 'mouse'
                  ) {
                    return;
                  }

                  clearLongPressTimer();
                  longPressRef.current.pointerId = e.pointerId;
                  longPressRef.current.startX = e.clientX;
                  longPressRef.current.startY = e.clientY;
                  longPressRef.current.suppressClickKey = null;

                  const targetRow = cell.row;
                  const targetCol = cell.col;
                  longPressRef.current.timerId = window.setTimeout(() => {
                    longPressRef.current.timerId = null;
                    longPressRef.current.pointerId = null;
                    longPressRef.current.suppressClickKey = key;
                    try {
                      navigator.vibrate?.(15);
                    } catch {
                      // 振動 API 非対応・拒否環境は無視する
                    }
                    onLongPressFlag?.(targetRow, targetCol);
                  }, LONG_PRESS_DURATION_MS);
                }}
                onPointerMove={(e) => {
                  const state = longPressRef.current;
                  if (state.timerId === null || state.pointerId !== e.pointerId) {
                    return;
                  }
                  const dx = e.clientX - state.startX;
                  const dy = e.clientY - state.startY;
                  if (Math.hypot(dx, dy) >= LONG_PRESS_MOVE_THRESHOLD_PX) {
                    clearLongPressTimer();
                  }
                }}
                onPointerUp={(e) => {
                  if (longPressRef.current.pointerId === e.pointerId) {
                    clearLongPressTimer();
                  }
                }}
                onPointerCancel={(e) => {
                  if (longPressRef.current.pointerId === e.pointerId) {
                    clearLongPressTimer();
                  }
                }}
                onClick={() => {
                  if (longPressRef.current.suppressClickKey === key) {
                    longPressRef.current.suppressClickKey = null;
                    return;
                  }
                  longPressRef.current.suppressClickKey = null;
                  onCellClick?.(cell.row, cell.col);
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  // タッチ長押し時の二重トグルを防ぐため、マウス右クリックのみ処理する
                  if (longPressRef.current.lastPointerType === 'mouse') {
                    onCellContextMenu?.(cell.row, cell.col);
                  }
                }}
                className={`relative aspect-square w-full touch-manipulation flex items-center justify-center focus-visible:outline-2 focus-visible:outline-sky-400 focus-visible:outline-offset-1 ${
                  isLarge ? 'min-w-[44px] min-h-[44px]' : ''
                } ${isRecentlyRevealed ? 'animate-cell-reveal' : ''} ${stateClass} ${hintRingClass}`}
              >
                {/* 未開封かつ旗が立っている場合（敗北時の答え表示中のみ誤旗へ赤×を重ねて判別） */}
                {!isRevealedForDisplay && cell.isFlagged && (
                  <>
                    <FlagIcon
                      className={isLarge ? 'w-7 h-7' : 'w-3/5 h-3/5 max-w-7 max-h-7'}
                    />
                    {isWrongFlag && (
                      <WrongFlagOverlayIcon
                        className={`pointer-events-none absolute ${
                          isLarge ? 'w-8 h-8' : 'w-4/5 h-4/5 max-w-8 max-h-8'
                        }`}
                      />
                    )}
                  </>
                )}

                {/* 開封済みかつ地雷の場合（爆発セルは強調、他の未発見地雷は答え表示時のみ控えめに表示） */}
                {isRevealedForDisplay && cell.isMine && (
                  <MineIcon
                    exploded={cell.isExploded}
                    className={`${isLarge ? 'w-7 h-7' : 'w-3/5 h-3/5 max-w-7 max-h-7'} ${
                      cell.isExploded ? '' : 'opacity-75'
                    }`}
                  />
                )}

                {/* 開封済みかつ周囲地雷数が 1 以上の場合 */}
                {isRevealedForDisplay && !cell.isMine && cell.adjacentMines > 0 && (
                  <span
                    className={`font-bold leading-none ${numberColor} ${
                      isLarge
                        ? 'text-xl'
                        : 'text-[clamp(0.75rem,3.2vw,1.125rem)]'
                    }`}
                  >
                    {cell.adjacentMines}
                  </span>
                )}
              </button>
            );
          }),
        )}
      </div>
    </div>
  );
}

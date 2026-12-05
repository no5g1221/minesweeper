import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BoardGrid } from './components/BoardGrid';
import { BottomDock } from './components/BottomDock';
import { HeaderHUD } from './components/HeaderHUD';
import { HintBanner } from './components/HintBanner';
import { StatsModal } from './components/StatsModal';
import {
  checkWin,
  chordCell,
  createEmptyBoard,
  flagRemainingMines,
  placeMines,
  resetBoardForRetry,
  revealAllMinesOnLoss,
  revealCell,
  toggleFlag,
} from './engine/board';
import { analyzeHint } from './engine/solver';
import {
  playCascade,
  playDig,
  playFlag,
  playHint,
  playLose,
  playWin,
} from './engine/sound';
import {
  DIFFICULTIES,
  type CellState,
  type Coord,
  type DifficultyKey,
  type DifficultyStats,
  type GameStatus,
  type HintResult,
  type InputMode,
  type SavedSession,
  type UserSettings,
} from './types/game';
import {
  clearSession,
  loadPersistedData,
  resetAllStats,
  saveSession,
  saveSettings,
  saveStats,
} from './utils/storage';

/**
 * 初期化時に使うゲーム状態一式
 */
type InitialGameState = {
  difficulty: DifficultyKey;
  board: CellState[][];
  status: GameStatus;
  minesPlaced: boolean;
  elapsedSec: number;
  hintsUsedThisGame: number;
};

/**
 * クリア時の記録更新バッジ状態
 */
type WinBadges = {
  isNewBest: boolean;
  isNewPureBest: boolean;
};

/**
 * 保存済みセッションが現在の難易度定義と整合し、プレイ中として復元可能かを判定して初期状態を返す
 */
function resolveInitialGameState(savedSession: SavedSession | null): InitialGameState {
  if (savedSession !== null && savedSession.status === 'playing') {
    const config = DIFFICULTIES[savedSession.difficulty];
    const rowCountMatches = savedSession.board.length === config.rows;
    const colCountMatches = savedSession.board.every(
      (rowCells) => rowCells.length === config.cols,
    );

    if (rowCountMatches && colCountMatches) {
      return {
        difficulty: savedSession.difficulty,
        board: savedSession.board,
        status: 'playing',
        minesPlaced: savedSession.minesPlaced,
        elapsedSec: savedSession.elapsedSec,
        hintsUsedThisGame: savedSession.hintsUsedThisGame,
      };
    }
  }

  return {
    difficulty: 'easy',
    board: createEmptyBoard(DIFFICULTIES.easy),
    status: 'idle',
    minesPlaced: false,
    elapsedSec: 0,
    hintsUsedThisGame: 0,
  };
}

/**
 * 勝敗確定時に盤面を覆い隠さず下部ドック直上へ表示するコンパクトな結果オーバーレイカード
 */
function GameResultBanner({
  status,
  elapsedSec,
  winBadges,
  onRetrySameBoard,
  onNewGame,
}: {
  status: 'won' | 'lost';
  elapsedSec: number;
  winBadges: WinBadges;
  onRetrySameBoard: () => void;
  onNewGame: () => void;
}) {
  const isWon = status === 'won';

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-2 z-20 px-3">
      <div
        role="status"
        aria-live="polite"
        className={`pointer-events-auto mx-auto w-full max-w-2xl rounded-xl border px-3 py-2 shadow-xl backdrop-blur-md flex flex-wrap items-center justify-between gap-2 ${
          isWon
            ? 'border-emerald-500/70 bg-slate-900/95 text-emerald-100 shadow-emerald-950/50'
            : 'border-rose-500/70 bg-slate-900/95 text-rose-100 shadow-rose-950/50'
        }`}
      >
        <div className="min-w-0 flex items-center gap-2">
          <span aria-hidden="true" className="text-lg leading-none">
            {isWon ? '🎉' : '💥'}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-sm font-bold leading-snug">
                {isWon ? `クリア！（${elapsedSec}秒）` : '地雷を踏みました'}
              </span>
              {isWon && winBadges.isNewBest && (
                <span className="inline-flex items-center rounded-md border border-sky-400/60 bg-sky-500/25 px-1.5 py-0.5 text-[11px] font-extrabold tracking-wide leading-none text-sky-200 shadow-sm">
                  NEW BEST
                </span>
              )}
              {isWon && winBadges.isNewPureBest && (
                <span className="inline-flex items-center rounded-md border border-amber-400/70 bg-amber-500/25 px-1.5 py-0.5 text-[11px] font-bold leading-none text-amber-200 shadow-sm">
                  ノーヒント最速！
                </span>
              )}
            </div>
            <p className="text-xs text-slate-300">
              {isWon
                ? 'すべての安全なマスを開封しました。'
                : '盤面の地雷・誤旗を確認して再挑戦できます。'}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {!isWon && (
            <button
              type="button"
              onClick={onRetrySameBoard}
              className="min-h-[44px] touch-manipulation rounded-lg border border-rose-400/50 bg-rose-500/20 px-3 text-xs font-bold text-rose-100 hover:bg-rose-500/30 active:scale-95 transition-all cursor-pointer"
            >
              同じ盤面でリトライ
            </button>
          )}
          <button
            type="button"
            onClick={onNewGame}
            className={`min-h-[44px] touch-manipulation rounded-lg px-3 text-xs font-bold active:scale-95 transition-all cursor-pointer ${
              isWon
                ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                : 'border border-slate-600 bg-slate-800 hover:bg-slate-700 text-slate-100'
            }`}
          >
            新しい盤面
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * MineLogic アプリケーションのルートコンポーネント
 */
export function App() {
  // 初期永続化データを一度だけ読み込み、セッション復帰と統計・設定を初期化する
  const [initialData] = useState(() => {
    const persisted = loadPersistedData();
    return {
      persisted,
      game: resolveInitialGameState(persisted.savedSession),
    };
  });

  const [difficulty, setDifficulty] = useState<DifficultyKey>(
    () => initialData.game.difficulty,
  );
  const [board, setBoard] = useState<CellState[][]>(() => initialData.game.board);
  const [status, setStatus] = useState<GameStatus>(() => initialData.game.status);
  const [minesPlaced, setMinesPlaced] = useState<boolean>(
    () => initialData.game.minesPlaced,
  );
  const [elapsedSec, setElapsedSec] = useState<number>(
    () => initialData.game.elapsedSec,
  );
  const [hintsUsedThisGame, setHintsUsedThisGame] = useState<number>(
    () => initialData.game.hintsUsedThisGame,
  );

  const [inputMode, setInputMode] = useState<InputMode>('dig');
  const [activeHint, setActiveHint] = useState<HintResult | null>(null);
  const [recentlyRevealedKeys, setRecentlyRevealedKeys] = useState<
    ReadonlySet<string>
  >(() => new Set());
  const [winBadges, setWinBadges] = useState<WinBadges>({
    isNewBest: false,
    isNewPureBest: false,
  });
  const [isStatsOpen, setIsStatsOpen] = useState<boolean>(false);
  const [pendingDifficulty, setPendingDifficulty] = useState<DifficultyKey | null>(
    null,
  );

  const [stats, setStats] = useState<Record<DifficultyKey, DifficultyStats>>(
    () => initialData.persisted.stats,
  );
  const [settings, setSettings] = useState<UserSettings>(
    () => initialData.persisted.settings,
  );

  // ページ非表示・アンロード時のオートセーブ用に最新のプレイ状態を ref で保持する
  const latestStateRef = useRef({
    difficulty,
    board,
    status,
    minesPlaced,
    elapsedSec,
    hintsUsedThisGame,
  });

  useEffect(() => {
    latestStateRef.current = {
      difficulty,
      board,
      status,
      minesPlaced,
      elapsedSec,
      hintsUsedThisGame,
    };
  }, [difficulty, board, status, minesPlaced, elapsedSec, hintsUsedThisGame]);

  // プレイ中かつモーダル・確認ダイアログ非表示の間のみ 1 秒ごとにタイマーを進める
  useEffect(() => {
    if (status !== 'playing' || isStatsOpen || pendingDifficulty !== null) {
      return;
    }

    const timerId = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);

    return () => {
      window.clearInterval(timerId);
    };
  }, [status, isStatsOpen, pendingDifficulty]);

  // タブ切替やページ離脱時に、直近の経過秒数を含めてプレイ中セッションを保存する
  useEffect(() => {
    const flushSessionOnHide = () => {
      const current = latestStateRef.current;
      if (current.status !== 'playing') {
        return;
      }
      saveSession({
        difficulty: current.difficulty,
        board: current.board,
        status: 'playing',
        minesPlaced: current.minesPlaced,
        elapsedSec: current.elapsedSec,
        hintsUsedThisGame: current.hintsUsedThisGame,
        updatedAt: Date.now(),
      });
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushSessionOnHide();
      }
    };

    window.addEventListener('pagehide', flushSessionOnHide);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', flushSessionOnHide);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  // 盤面上の旗数を集計し、選択中難易度の総地雷数から残り地雷数を算出する
  const remainingMines = useMemo(() => {
    let flaggedCount = 0;
    for (const rowCells of board) {
      for (const cell of rowCells) {
        if (!cell.isRevealed && cell.isFlagged) {
          flaggedCount += 1;
        }
      }
    }
    return DIFFICULTIES[difficulty].mines - flaggedCount;
  }, [board, difficulty]);

  /**
   * 現在の進行状態からセッションを組み立てて localStorage へオートセーブする
   */
  const persistPlayingSession = useCallback(
    (
      nextDifficulty: DifficultyKey,
      nextBoard: CellState[][],
      nextMinesPlaced: boolean,
      nextElapsedSec: number,
      nextHintsUsed: number,
    ) => {
      saveSession({
        difficulty: nextDifficulty,
        board: nextBoard,
        status: 'playing',
        minesPlaced: nextMinesPlaced,
        elapsedSec: nextElapsedSec,
        hintsUsedThisGame: nextHintsUsed,
        updatedAt: Date.now(),
      });
    },
    [],
  );

  /**
   * 指定難易度で新しい空盤面を開始する
   */
  const startNewGame = useCallback((targetDifficulty: DifficultyKey) => {
    setDifficulty(targetDifficulty);
    setBoard(createEmptyBoard(DIFFICULTIES[targetDifficulty]));
    setStatus('idle');
    setMinesPlaced(false);
    setElapsedSec(0);
    setHintsUsedThisGame(0);
    setActiveHint(null);
    setRecentlyRevealedKeys(new Set());
    setWinBadges({ isNewBest: false, isNewPureBest: false });
    setPendingDifficulty(null);
    clearSession();
  }, []);

  /**
   * 敗北時に同じ地雷配置のまま盤面をリセットしてリトライする
   */
  const handleRetrySameBoard = useCallback(() => {
    setBoard((prevBoard) => resetBoardForRetry(prevBoard));
    setStatus('idle');
    setMinesPlaced(true);
    setElapsedSec(0);
    setHintsUsedThisGame(0);
    setActiveHint(null);
    setRecentlyRevealedKeys(new Set());
    setWinBadges({ isNewBest: false, isNewPureBest: false });
    clearSession();
  }, []);

  /**
   * セル開封（通常オープンまたはコード開け）の結果を反映し、効果音・アニメ・勝敗確定・オートセーブを行う
   */
  const applyRevealOutcome = useCallback(
    (
      nextBoard: CellState[][],
      hitMine: boolean,
      revealedCoords: Coord[],
      nextMinesPlaced: boolean,
    ) => {
      setActiveHint(null);
      setRecentlyRevealedKeys(
        new Set(revealedCoords.map((coord) => `${coord.row}-${coord.col}`)),
      );

      if (hitMine) {
        playLose(settings.soundEnabled);
        const revealedLossBoard = revealAllMinesOnLoss(nextBoard);
        setBoard(revealedLossBoard);
        setStatus('lost');
        setMinesPlaced(nextMinesPlaced);
        setWinBadges({ isNewBest: false, isNewPureBest: false });

        const currentDiffStats = stats[difficulty];
        const updatedStats: Record<DifficultyKey, DifficultyStats> = {
          ...stats,
          [difficulty]: {
            ...currentDiffStats,
            played: currentDiffStats.played + 1,
            hintsUsed: currentDiffStats.hintsUsed + hintsUsedThisGame,
          },
        };
        setStats(updatedStats);
        saveStats(updatedStats);
        clearSession();
        return;
      }

      if (checkWin(nextBoard)) {
        playWin(settings.soundEnabled);
        const wonBoard = flagRemainingMines(nextBoard);
        setBoard(wonBoard);
        setStatus('won');
        setMinesPlaced(nextMinesPlaced);

        const currentDiffStats = stats[difficulty];
        const isNewBest =
          currentDiffStats.bestTimeSec === null ||
          elapsedSec < currentDiffStats.bestTimeSec;
        const isNewPureBest =
          hintsUsedThisGame === 0 &&
          (currentDiffStats.pureBestTimeSec === null ||
            elapsedSec < currentDiffStats.pureBestTimeSec);

        setWinBadges({ isNewBest, isNewPureBest });

        const nextBest =
          currentDiffStats.bestTimeSec === null
            ? elapsedSec
            : Math.min(currentDiffStats.bestTimeSec, elapsedSec);
        const nextPureBest =
          hintsUsedThisGame === 0
            ? currentDiffStats.pureBestTimeSec === null
              ? elapsedSec
              : Math.min(currentDiffStats.pureBestTimeSec, elapsedSec)
            : currentDiffStats.pureBestTimeSec;

        const updatedStats: Record<DifficultyKey, DifficultyStats> = {
          ...stats,
          [difficulty]: {
            ...currentDiffStats,
            played: currentDiffStats.played + 1,
            won: currentDiffStats.won + 1,
            bestTimeSec: nextBest,
            pureBestTimeSec: nextPureBest,
            hintsUsed: currentDiffStats.hintsUsed + hintsUsedThisGame,
          },
        };
        setStats(updatedStats);
        saveStats(updatedStats);
        clearSession();
        return;
      }

      if (revealedCoords.length > 1) {
        playCascade(settings.soundEnabled);
      } else if (revealedCoords.length === 1) {
        playDig(settings.soundEnabled);
      }

      setBoard(nextBoard);
      setStatus('playing');
      setMinesPlaced(nextMinesPlaced);
      persistPlayingSession(
        difficulty,
        nextBoard,
        nextMinesPlaced,
        elapsedSec,
        hintsUsedThisGame,
      );
    },
    [
      difficulty,
      elapsedSec,
      hintsUsedThisGame,
      persistPlayingSession,
      settings.soundEnabled,
      stats,
    ],
  );

  /**
   * 指定座標の未開封セルに対して旗を切り替える共通処理（旗モードタップ・長押し・右クリック共用）
   */
  const toggleFlagAt = useCallback(
    (row: number, col: number) => {
      if (status === 'won' || status === 'lost') {
        return;
      }
      const targetCell = board[row]?.[col];
      if (!targetCell || targetCell.isRevealed) {
        return;
      }

      const nextBoard = toggleFlag(board, row, col);
      if (nextBoard === board) {
        return;
      }

      playFlag(settings.soundEnabled);
      setBoard(nextBoard);
      setActiveHint(null);
      setRecentlyRevealedKeys(new Set());

      if (status === 'playing') {
        persistPlayingSession(
          difficulty,
          nextBoard,
          minesPlaced,
          elapsedSec,
          hintsUsedThisGame,
        );
      }
    },
    [
      board,
      difficulty,
      elapsedSec,
      hintsUsedThisGame,
      minesPlaced,
      persistPlayingSession,
      settings.soundEnabled,
      status,
    ],
  );

  /**
   * セルのタップ／クリック処理
   * - 未開封マス: inputMode に応じて掘る（初手なら安全地雷配置）または旗切替
   * - 開封済み数字マス: 周囲の旗数が一致していればコード開けを実行
   */
  const handleCellClick = useCallback(
    (row: number, col: number) => {
      if (status === 'won' || status === 'lost') {
        return;
      }

      const targetCell = board[row]?.[col];
      if (!targetCell) {
        return;
      }

      // 開封済みの数字マスをタップした場合はコード開けを実行する
      if (targetCell.isRevealed) {
        if (targetCell.isMine || targetCell.adjacentMines <= 0) {
          return;
        }
        const chordResult = chordCell(board, row, col);
        if (!chordResult.hitMine && chordResult.revealedCoords.length === 0) {
          return;
        }
        applyRevealOutcome(
          chordResult.board,
          chordResult.hitMine,
          chordResult.revealedCoords,
          minesPlaced,
        );
        return;
      }

      // 旗モード時は未開封マスの旗を切り替える
      if (inputMode === 'flag') {
        toggleFlagAt(row, col);
        return;
      }

      // 掘るモード時：旗が立っているマスは誤爆防止のためそのまま無視する
      if (targetCell.isFlagged) {
        return;
      }

      let workingBoard = board;
      let nextMinesPlaced = minesPlaced;

      // 初回タップ時は安全地雷配置を行ってから即オープンする
      if (!minesPlaced) {
        workingBoard = placeMines(
          board,
          row,
          col,
          DIFFICULTIES[difficulty].mines,
        );
        nextMinesPlaced = true;
      }

      const revealResult = revealCell(workingBoard, row, col);
      if (
        !revealResult.hitMine &&
        revealResult.revealedCoords.length === 0 &&
        nextMinesPlaced === minesPlaced
      ) {
        return;
      }

      applyRevealOutcome(
        revealResult.board,
        revealResult.hitMine,
        revealResult.revealedCoords,
        nextMinesPlaced,
      );
    },
    [
      applyRevealOutcome,
      board,
      difficulty,
      inputMode,
      minesPlaced,
      status,
      toggleFlagAt,
    ],
  );

  /**
   * 難易度セレクタ変更時（プレイ中なら誤操作防止の確認ダイアログを挟む）
   */
  const handleDifficultyChange = (nextDifficulty: DifficultyKey) => {
    if (nextDifficulty === difficulty) {
      return;
    }

    if (status === 'playing') {
      setPendingDifficulty(nextDifficulty);
      return;
    }

    startNewGame(nextDifficulty);
  };

  /**
   * リセットボタン押下時は現在の難易度で新しい盤面を開始する
   */
  const handleReset = () => {
    startNewGame(difficulty);
  };

  /**
   * ユーザー設定を更新して localStorage へ永続化する
   */
  const handleUpdateSettings = (nextSettings: UserSettings) => {
    setSettings(nextSettings);
    saveSettings(nextSettings);
  };

  /**
   * 盤面ズームモード（全体表示 / 拡大表示）を切り替えて永続化する
   */
  const handleToggleZoom = () => {
    handleUpdateSettings({
      ...settings,
      zoomMode: settings.zoomMode === 'fit' ? 'large' : 'fit',
    });
  };

  /**
   * 効果音の有効/無効を切り替えて永続化する
   */
  const handleToggleSound = () => {
    handleUpdateSettings({
      ...settings,
      soundEnabled: !settings.soundEnabled,
    });
  };

  /**
   * 定石ヒント解析を実行し、盤面ハイライト・解説バナー・効果音を表示する
   */
  const handleRequestHint = () => {
    if (status !== 'playing') {
      return;
    }

    if (activeHint !== null) {
      setActiveHint(null);
      return;
    }

    const hint = analyzeHint(board, DIFFICULTIES[difficulty].mines);
    const nextHintsUsed = hintsUsedThisGame + 1;
    playHint(settings.soundEnabled);
    setActiveHint(hint);
    setHintsUsedThisGame(nextHintsUsed);
    persistPlayingSession(
      difficulty,
      board,
      minesPlaced,
      elapsedSec,
      nextHintsUsed,
    );
  };

  /**
   * 全難易度の統計記録をリセットする
   */
  const handleResetStats = () => {
    const nextStats = resetAllStats();
    setStats(nextStats);
  };

  return (
    <div className="h-dvh w-full bg-slate-950 text-slate-100 flex flex-col overflow-hidden select-none">
      {/* 上部 HUD */}
      <HeaderHUD
        difficulty={difficulty}
        onDifficultyChange={handleDifficultyChange}
        remainingMines={remainingMines}
        elapsedSec={elapsedSec}
        status={status}
        onReset={handleReset}
        onOpenStats={() => setIsStatsOpen(true)}
      />

      {/* 中央スクロール可能盤面エリア（ヒント・結果オーバーレイを重ねてレイアウトのガタつきを防ぐ） */}
      <main className="relative flex-1 min-h-0 w-full flex flex-col overflow-hidden">
        <HintBanner hint={activeHint} onDismiss={() => setActiveHint(null)} />

        <BoardGrid
          board={board}
          zoomMode={settings.zoomMode}
          activeHint={activeHint}
          gameStatus={status}
          longPressFlag={settings.longPressFlag}
          recentlyRevealedKeys={recentlyRevealedKeys}
          onCellClick={handleCellClick}
          onLongPressFlag={toggleFlagAt}
          onCellContextMenu={toggleFlagAt}
        />

        {(status === 'won' || status === 'lost') && (
          <GameResultBanner
            status={status}
            elapsedSec={elapsedSec}
            winBadges={winBadges}
            onRetrySameBoard={handleRetrySameBoard}
            onNewGame={handleReset}
          />
        )}
      </main>

      {/* 下部片手操作ドック */}
      <BottomDock
        inputMode={inputMode}
        onInputModeChange={setInputMode}
        zoomMode={settings.zoomMode}
        onToggleZoom={handleToggleZoom}
        soundEnabled={settings.soundEnabled}
        onToggleSound={handleToggleSound}
        onRequestHint={handleRequestHint}
        hintActive={activeHint !== null}
        hintDisabled={status !== 'playing'}
      />

      {/* 統計・設定モーダル */}
      <StatsModal
        isOpen={isStatsOpen}
        onClose={() => setIsStatsOpen(false)}
        stats={stats}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        onResetStats={handleResetStats}
      />

      {/* プレイ中の難易度切り替え確認ダイアログ */}
      {pendingDifficulty !== null && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPendingDifficulty(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="difficulty-confirm-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-900 p-4 shadow-2xl space-y-4"
          >
            <div className="space-y-1.5">
              <h2
                id="difficulty-confirm-title"
                className="text-base font-bold text-slate-100"
              >
                難易度を切り替えますか？
              </h2>
              <p className="text-xs leading-relaxed text-slate-300">
                現在の「{DIFFICULTIES[difficulty].label}」の進行状況はリセットされ、「
                {DIFFICULTIES[pendingDifficulty].label}」の新しい盤面を開始します。
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPendingDifficulty(null)}
                className="min-h-[44px] touch-manipulation rounded-xl border border-slate-700 bg-slate-800 text-sm font-semibold text-slate-200 hover:bg-slate-700 active:scale-95 transition-all cursor-pointer"
              >
                キャンセル
              </button>
              <button
                type="button"
                onClick={() => startNewGame(pendingDifficulty)}
                className="min-h-[44px] touch-manipulation rounded-xl bg-sky-500 hover:bg-sky-400 text-sm font-bold text-slate-950 active:scale-95 transition-all cursor-pointer"
              >
                切り替える
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;

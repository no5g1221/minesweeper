import { DIFFICULTIES } from '../types/game';
import type {
  CellState,
  DifficultyKey,
  DifficultyStats,
  GameStatus,
  PersistedData,
  SavedSession,
  UserSettings,
  ZoomMode,
} from '../types/game';

/**
 * localStorage に永続化データを保存する際のキー
 */
export const STORAGE_KEY = 'ms_trainer_v1';

/**
 * 値がプレーンなオブジェクト（配列や null を除くレコード）かどうかを判定する
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * 値が有限数かどうかを判定する
 */
function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/**
 * 値が有限の非負数かどうかを判定する
 */
function isFiniteNonNegativeNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

/**
 * 値が null または有限の非負数かどうかを判定する
 */
function isNullableNonNegativeNumber(value: unknown): value is number | null {
  return value === null || isFiniteNonNegativeNumber(value);
}

/**
 * 値が undefined または真偽値かどうかを判定する
 */
function isOptionalBoolean(value: unknown): value is boolean | undefined {
  return value === undefined || typeof value === 'boolean';
}

/**
 * 値が 0 以上の整数かどうかを判定する
 */
function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

/**
 * 値が有効な難易度キーかどうかを判定する
 */
function isDifficultyKey(value: unknown): value is DifficultyKey {
  return value === 'easy' || value === 'medium' || value === 'hard';
}

/**
 * 値が有効なゲーム状態かどうかを判定する
 */
function isGameStatus(value: unknown): value is GameStatus {
  return value === 'idle' || value === 'playing' || value === 'won' || value === 'lost';
}

/**
 * 値が有効なズームモードかどうかを判定する
 */
function isZoomMode(value: unknown): value is ZoomMode {
  return value === 'fit' || value === 'large';
}

/**
 * 単一難易度の初期統計データを生成する
 */
export function createDefaultDifficultyStats(): DifficultyStats {
  return {
    played: 0,
    won: 0,
    bestTimeSec: null,
    pureBestTimeSec: null,
    hintsUsed: 0,
  };
}

/**
 * 全難易度分の初期統計データマップを生成する
 */
export function createDefaultStats(): Record<DifficultyKey, DifficultyStats> {
  return {
    easy: createDefaultDifficultyStats(),
    medium: createDefaultDifficultyStats(),
    hard: createDefaultDifficultyStats(),
  };
}

/**
 * 初期ユーザー設定を生成する
 */
export function createDefaultSettings(): UserSettings {
  return {
    soundEnabled: true,
    longPressFlag: true,
    zoomMode: 'fit',
  };
}

/**
 * 永続化データ全体の初期値を生成する
 */
export function createDefaultPersistedData(): PersistedData {
  return {
    version: 1,
    stats: createDefaultStats(),
    settings: createDefaultSettings(),
    savedSession: null,
  };
}

/**
 * 単一難易度の統計データを検証し、不正な場合は初期値へフォールバックする
 */
function parseDifficultyStats(raw: unknown): DifficultyStats {
  if (!isRecord(raw)) {
    return createDefaultDifficultyStats();
  }

  if (
    !isNonNegativeInteger(raw.played) ||
    !isNonNegativeInteger(raw.won) ||
    !isNonNegativeInteger(raw.hintsUsed) ||
    !isNullableNonNegativeNumber(raw.bestTimeSec) ||
    !isNullableNonNegativeNumber(raw.pureBestTimeSec)
  ) {
    return createDefaultDifficultyStats();
  }

  return {
    played: raw.played,
    won: raw.won,
    bestTimeSec: raw.bestTimeSec,
    pureBestTimeSec: raw.pureBestTimeSec,
    hintsUsed: raw.hintsUsed,
  };
}

/**
 * 全難易度の統計データマップを検証し、不正な難易度は個別に初期値へフォールバックする
 */
function parseStats(raw: unknown): Record<DifficultyKey, DifficultyStats> {
  if (!isRecord(raw)) {
    return createDefaultStats();
  }

  return {
    easy: parseDifficultyStats(raw.easy),
    medium: parseDifficultyStats(raw.medium),
    hard: parseDifficultyStats(raw.hard),
  };
}

/**
 * ユーザー設定をプロパティ単位で検証し、不正なプロパティのみ初期値へフォールバックする
 */
function parseSettings(raw: unknown): UserSettings {
  const defaults = createDefaultSettings();
  if (!isRecord(raw)) {
    return defaults;
  }

  return {
    soundEnabled:
      typeof raw.soundEnabled === 'boolean' ? raw.soundEnabled : defaults.soundEnabled,
    longPressFlag:
      typeof raw.longPressFlag === 'boolean' ? raw.longPressFlag : defaults.longPressFlag,
    zoomMode: isZoomMode(raw.zoomMode) ? raw.zoomMode : defaults.zoomMode,
  };
}

/**
 * 盤面上の 1 マス分データを検証し、不正な場合は null を返す
 */
function parseCellState(raw: unknown): CellState | null {
  if (!isRecord(raw)) {
    return null;
  }

  if (
    !isNonNegativeInteger(raw.row) ||
    !isNonNegativeInteger(raw.col) ||
    typeof raw.isMine !== 'boolean' ||
    typeof raw.isRevealed !== 'boolean' ||
    typeof raw.isFlagged !== 'boolean' ||
    !isNonNegativeInteger(raw.adjacentMines) ||
    !isOptionalBoolean(raw.isExploded)
  ) {
    return null;
  }

  return {
    row: raw.row,
    col: raw.col,
    isMine: raw.isMine,
    isRevealed: raw.isRevealed,
    isFlagged: raw.isFlagged,
    adjacentMines: raw.adjacentMines,
    ...(raw.isExploded !== undefined ? { isExploded: raw.isExploded } : {}),
  };
}

/**
 * 保存済みゲームセッションを厳密に検証し、不正な場合は null へフォールバックする
 */
function parseSavedSession(raw: unknown): SavedSession | null {
  if (raw === null || !isRecord(raw)) {
    return null;
  }

  if (
    !isDifficultyKey(raw.difficulty) ||
    !isGameStatus(raw.status) ||
    typeof raw.minesPlaced !== 'boolean' ||
    !isFiniteNonNegativeNumber(raw.elapsedSec) ||
    !isFiniteNonNegativeNumber(raw.hintsUsedThisGame) ||
    !isFiniteNumber(raw.updatedAt) ||
    !Array.isArray(raw.board)
  ) {
    return null;
  }

  const expected = DIFFICULTIES[raw.difficulty];
  if (raw.board.length < expected.rows) {
    return null;
  }

  const parsedBoard: CellState[][] = [];
  for (const rowItem of raw.board) {
    if (!Array.isArray(rowItem) || rowItem.length < expected.cols) {
      return null;
    }

    const parsedRow: CellState[] = [];
    for (const cellItem of rowItem) {
      const parsedCell = parseCellState(cellItem);
      if (parsedCell === null) {
        return null;
      }
      parsedRow.push(parsedCell);
    }
    parsedBoard.push(parsedRow);
  }

  return {
    difficulty: raw.difficulty,
    board: parsedBoard,
    status: raw.status,
    minesPlaced: raw.minesPlaced,
    elapsedSec: raw.elapsedSec,
    hintsUsedThisGame: raw.hintsUsedThisGame,
    usedUndoThisGame:
      typeof raw.usedUndoThisGame === 'boolean' ? raw.usedUndoThisGame : false,
    updatedAt: raw.updatedAt,
  };
}

/**
 * 永続化データを localStorage へ安全に書き込む（QuotaExceededError / SecurityError 等は無視する）
 */
function writePersistedData(data: PersistedData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ストレージ容量超過やプライベートブラウズ等のアクセス制限時は例外を握りつぶす
  }
}

/**
 * localStorage から永続化データを読み込み、スキーマ検証の上で返す
 * 未保存・JSON 破損・バージョン不一致・型不整合時は安全に初期値へフォールバックする
 */
export function loadPersistedData(): PersistedData {
  let rawJson: string | null = null;
  try {
    rawJson = localStorage.getItem(STORAGE_KEY);
  } catch {
    return createDefaultPersistedData();
  }

  if (rawJson === null) {
    return createDefaultPersistedData();
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return createDefaultPersistedData();
  }

  if (!isRecord(parsed) || parsed.version !== 1) {
    return createDefaultPersistedData();
  }

  return {
    version: 1,
    stats: parseStats(parsed.stats),
    settings: parseSettings(parsed.settings),
    savedSession: parseSavedSession(parsed.savedSession),
  };
}

/**
 * 設定や保存セッションを保持したまま、統計データのみを部分更新して保存する
 */
export function saveStats(stats: Record<DifficultyKey, DifficultyStats>): void {
  const current = loadPersistedData();
  writePersistedData({
    ...current,
    version: 1,
    stats,
  });
}

/**
 * 統計や保存セッションを保持したまま、ユーザー設定のみを部分更新して保存する
 */
export function saveSettings(settings: UserSettings): void {
  const current = loadPersistedData();
  writePersistedData({
    ...current,
    version: 1,
    settings,
  });
}

/**
 * 統計や設定を保持したまま、ゲームセッションのみを部分更新して保存する
 */
export function saveSession(session: SavedSession): void {
  const current = loadPersistedData();
  writePersistedData({
    ...current,
    version: 1,
    savedSession: session,
  });
}

/**
 * 統計や設定を保持したまま、保存済みゲームセッションのみを削除する
 */
export function clearSession(): void {
  const current = loadPersistedData();
  writePersistedData({
    ...current,
    version: 1,
    savedSession: null,
  });
}

/**
 * 設定と保存済みセッションを保持したまま、全難易度の統計データのみを初期値へリセットして保存する
 */
export function resetAllStats(): Record<DifficultyKey, DifficultyStats> {
  const nextStats = createDefaultStats();
  const current = loadPersistedData();
  writePersistedData({
    ...current,
    version: 1,
    stats: nextStats,
  });
  return nextStats;
}

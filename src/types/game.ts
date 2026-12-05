/**
 * 難易度キー
 * - easy: 初級
 * - medium: 中級
 * - hard: 上級
 */
export type DifficultyKey = 'easy' | 'medium' | 'hard';

/**
 * 難易度ごとの盤面・地雷数設定
 */
export type DifficultyConfig = {
  /** 難易度キー */
  key: DifficultyKey;
  /** 表示用ラベル */
  label: string;
  /** 列数 */
  cols: number;
  /** 行数 */
  rows: number;
  /** 地雷数 */
  mines: number;
};

/**
 * 各難易度の固定設定マップ
 */
export const DIFFICULTIES: Record<DifficultyKey, DifficultyConfig> = {
  easy: { key: 'easy', label: '初級', cols: 7, rows: 9, mines: 10 },
  medium: { key: 'medium', label: '中級', cols: 9, rows: 14, mines: 22 },
  hard: { key: 'hard', label: '上級', cols: 12, rows: 20, mines: 48 },
};

/**
 * 盤面上の 1 マスの状態
 */
export type CellState = {
  /** 行インデックス（0 始まり） */
  row: number;
  /** 列インデックス（0 始まり） */
  col: number;
  /** 地雷が埋まっているかどうか */
  isMine: boolean;
  /** すでに開かれているかどうか */
  isRevealed: boolean;
  /** 旗が立てられているかどうか */
  isFlagged: boolean;
  /** 周囲 8 マスの地雷数 */
  adjacentMines: number;
  /** 敗北時に踏んで爆発したマスかどうか */
  isExploded?: boolean;
};

/**
 * ゲーム全体の進行状態
 */
export type GameStatus = 'idle' | 'playing' | 'won' | 'lost';

/**
 * タップ時の操作モード（掘る / 旗を立てる）
 */
export type InputMode = 'dig' | 'flag';

/**
 * 盤面の拡大表示モード
 */
export type ZoomMode = 'fit' | 'large';

/**
 * 定石ソルバーが返す論理ヒントの種別
 */
export type HintType =
  | 'contradiction'
  | 'flag_mismatch'
  | 'basic_safe'
  | 'basic_mine'
  | 'pattern_1_1'
  | 'pattern_1_2'
  | 'subset_safe'
  | 'subset_mine'
  | 'remaining_mines'
  | 'no_logic';

/**
 * 盤面上の座標
 */
export type Coord = {
  /** 行インデックス */
  row: number;
  /** 列インデックス */
  col: number;
};

/**
 * 定石ソルバーによるヒント解析結果
 */
export type HintResult = {
  /** 検出された定石・状況の種別 */
  type: HintType;
  /** ヒントの見出し */
  title: string;
  /** ヒントの解説文 */
  explanation: string;
  /** 根拠となる盤面上のセル座標一覧 */
  evidenceCells: Coord[];
  /** 次の手として推奨される対象セル座標一覧 */
  targetCells: Coord[];
  /** 対象セルに対して推奨される操作（安全に掘れる / 地雷として旗を立てる） */
  targetAction?: 'safe' | 'mine';
};

/**
 * 難易度別のプレイ統計情報
 */
export type DifficultyStats = {
  /** プレイ回数 */
  played: number;
  /** クリア回数 */
  won: number;
  /** 最短クリアタイム（秒、未クリア時は null） */
  bestTimeSec: number | null;
  /** ヒント未使用での最短クリアタイム（秒、未達成時は null） */
  pureBestTimeSec: number | null;
  /** 累計ヒント使用回数 */
  hintsUsed: number;
};

/**
 * ユーザー設定
 */
export type UserSettings = {
  /** 効果音の有効/無効 */
  soundEnabled: boolean;
  /** 長押しによる旗立ての有効/無効 */
  longPressFlag: boolean;
  /** 盤面ズームモード */
  zoomMode: ZoomMode;
};

/**
 * 中断・再開用の保存済みゲームセッション
 */
export type SavedSession = {
  /** 選択中の難易度 */
  difficulty: DifficultyKey;
  /** 盤面の 2 次元配列 */
  board: CellState[][];
  /** ゲーム進行状態 */
  status: GameStatus;
  /** 初手タップ後に地雷配置が完了しているか */
  minesPlaced: boolean;
  /** 経過時間（秒） */
  elapsedSec: number;
  /** 今回のゲームでのヒント使用回数 */
  hintsUsedThisGame: number;
  /** このゲームで「一手戻る（Undo）」を使用したか（旧データ互換のためオプショナル） */
  usedUndoThisGame?: boolean;
  /** 最終更新タイムスタンプ（ミリ秒） */
  updatedAt: number;
};

/**
 * localStorage に永続化するデータ全体
 */
export type PersistedData = {
  /** スキーマバージョン */
  version: 1;
  /** 難易度別の統計データ */
  stats: Record<DifficultyKey, DifficultyStats>;
  /** ユーザー設定 */
  settings: UserSettings;
  /** 保存中のゲームセッション（存在しない場合は null） */
  savedSession: SavedSession | null;
};

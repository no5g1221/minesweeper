import type { CellState, Coord, DifficultyConfig } from '../types/game';

/**
 * セル開封操作（通常開封・コード開け）の実行結果
 */
export type RevealResult = {
  /** 更新後の盤面配列 */
  board: CellState[][];
  /** 地雷を踏んで爆発したかどうか */
  hitMine: boolean;
  /** この操作で新たに開封されたセル座標の一覧 */
  revealedCoords: Coord[];
};

/**
 * 座標が盤面の有効範囲内に収まっているか判定する
 */
function isInBounds(rows: number, cols: number, row: number, col: number): boolean {
  return row >= 0 && row < rows && col >= 0 && col < cols;
}

/**
 * 盤面配列をイミュータブルに扱うためのディープコピーを作成する
 */
function cloneBoard(board: CellState[][]): CellState[][] {
  return board.map((rowCells) =>
    rowCells.map((cell) => ({
      row: cell.row,
      col: cell.col,
      isMine: cell.isMine,
      isRevealed: cell.isRevealed,
      isFlagged: cell.isFlagged,
      adjacentMines: cell.adjacentMines,
      ...(cell.isExploded !== undefined ? { isExploded: cell.isExploded } : {}),
    })),
  );
}

/**
 * 指定されたマスの周囲 8 マス（盤面内の有効座標のみ）を返す
 */
export function getNeighbors(
  rows: number,
  cols: number,
  row: number,
  col: number,
): Coord[] {
  const neighbors: Coord[] = [];
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      if (dr === 0 && dc === 0) continue;
      const nr = row + dr;
      const nc = col + dc;
      if (isInBounds(rows, cols, nr, nc)) {
        neighbors.push({ row: nr, col: nc });
      }
    }
  }
  return neighbors;
}

/**
 * 指定された難易度設定に基づき、すべて未開封・未配置の空盤面を生成する
 */
export function createEmptyBoard(config: DifficultyConfig): CellState[][] {
  return Array.from({ length: config.rows }, (_, row) =>
    Array.from({ length: config.cols }, (_, col) => ({
      row,
      col,
      isMine: false,
      isRevealed: false,
      isFlagged: false,
      adjacentMines: 0,
    })),
  );
}

/**
 * 初手安全保証付きで地雷を配置し、全マスの周囲地雷数（adjacentMines）を計算する
 *
 * `safeRow`, `safeCol` およびその周囲 8 マス（計最大 9 マス）には絶対に地雷を配置しない。
 */
export function placeMines(
  board: CellState[][],
  safeRow: number,
  safeCol: number,
  mineCount: number,
): CellState[][] {
  const rows = board.length;
  const cols = board[0]?.length ?? 0;
  const nextBoard = cloneBoard(board);

  // 配置前に既存フラグ以外の地雷・爆発情報を初期化する
  const candidates: Coord[] = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const cell = nextBoard[r][c];
      cell.isMine = false;
      cell.adjacentMines = 0;
      delete cell.isExploded;

      // 初手タップ地点および周囲 8 マスは安全領域として除外する
      if (Math.abs(r - safeRow) <= 1 && Math.abs(c - safeCol) <= 1) {
        continue;
      }
      candidates.push({ row: r, col: c });
    }
  }

  // Fisher-Yates シャッフルで候補座標から偏りなく地雷を配置する
  const targetMines = Math.max(0, Math.min(mineCount, candidates.length));
  for (let i = candidates.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const temp = candidates[i];
    candidates[i] = candidates[j];
    candidates[j] = temp;
  }

  for (let i = 0; i < targetMines; i += 1) {
    const { row, col } = candidates[i];
    nextBoard[row][col].isMine = true;
  }

  // 全セルの周囲 8 マスの地雷数を正確に計算する
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if (nextBoard[r][c].isMine) continue;
      let count = 0;
      for (const n of getNeighbors(rows, cols, r, c)) {
        if (nextBoard[n.row][n.col].isMine) {
          count += 1;
        }
      }
      nextBoard[r][c].adjacentMines = count;
    }
  }

  return nextBoard;
}

/**
 * 反復 BFS により、指定された安全な開始セルから連鎖オープンを実行する
 * 呼び出し元でクローン済みの `nextBoard` を直接更新する内部ヘルパー
 */
function floodRevealSafeCell(
  nextBoard: CellState[][],
  startRow: number,
  startCol: number,
  revealedCoords: Coord[],
): void {
  const rows = nextBoard.length;
  const cols = nextBoard[0]?.length ?? 0;
  const startCell = nextBoard[startRow][startCol];

  if (startCell.isRevealed || startCell.isFlagged || startCell.isMine) {
    return;
  }

  // キューへ追加する時点で isRevealed = true にして重複エンキューを防ぐ
  startCell.isRevealed = true;
  revealedCoords.push({ row: startRow, col: startCol });

  const queue: Coord[] = [{ row: startRow, col: startCol }];
  let head = 0;

  while (head < queue.length) {
    const current = queue[head];
    head += 1;

    const currentCell = nextBoard[current.row][current.col];
    if (currentCell.adjacentMines !== 0) {
      continue;
    }

    for (const n of getNeighbors(rows, cols, current.row, current.col)) {
      const neighbor = nextBoard[n.row][n.col];
      if (!neighbor.isRevealed && !neighbor.isFlagged && !neighbor.isMine) {
        neighbor.isRevealed = true;
        revealedCoords.push({ row: n.row, col: n.col });
        if (neighbor.adjacentMines === 0) {
          queue.push({ row: n.row, col: n.col });
        }
      }
    }
  }
}

/**
 * 指定セルを開封する（空白マスはキューを用いた反復 BFS で安全に連鎖オープンする）
 *
 * すでに開封済みまたは旗が立っているセルは何もせず元の盤面を返す。
 */
export function revealCell(
  board: CellState[][],
  row: number,
  col: number,
): RevealResult {
  const rows = board.length;
  const cols = board[0]?.length ?? 0;

  if (!isInBounds(rows, cols, row, col)) {
    return { board, hitMine: false, revealedCoords: [] };
  }

  const target = board[row][col];
  if (target.isRevealed || target.isFlagged) {
    return { board, hitMine: false, revealedCoords: [] };
  }

  const nextBoard = cloneBoard(board);
  const nextTarget = nextBoard[row][col];

  if (nextTarget.isMine) {
    nextTarget.isRevealed = true;
    nextTarget.isExploded = true;
    return {
      board: nextBoard,
      hitMine: true,
      revealedCoords: [{ row, col }],
    };
  }

  const revealedCoords: Coord[] = [];
  floodRevealSafeCell(nextBoard, row, col, revealedCoords);

  return {
    board: nextBoard,
    hitMine: false,
    revealedCoords,
  };
}

/**
 * 開封済みの数字セルに対してコード開け（周囲一括オープン）を実行する
 *
 * 周囲 8 マスの旗数が `adjacentMines` と一致している場合のみ、残りの未開封・未旗セルを開封する。
 * 誤旗がある状態で地雷を開けてしまった場合も正しく爆発判定を行う。
 */
export function chordCell(
  board: CellState[][],
  row: number,
  col: number,
): RevealResult {
  const rows = board.length;
  const cols = board[0]?.length ?? 0;

  if (!isInBounds(rows, cols, row, col)) {
    return { board, hitMine: false, revealedCoords: [] };
  }

  const center = board[row][col];
  if (!center.isRevealed || center.isMine || center.adjacentMines <= 0) {
    return { board, hitMine: false, revealedCoords: [] };
  }

  const neighbors = getNeighbors(rows, cols, row, col);
  let flagCount = 0;
  const unflaggedUnrevealed: Coord[] = [];

  for (const n of neighbors) {
    const cell = board[n.row][n.col];
    if (!cell.isRevealed && cell.isFlagged) {
      flagCount += 1;
    } else if (!cell.isRevealed && !cell.isFlagged) {
      unflaggedUnrevealed.push(n);
    }
  }

  if (flagCount !== center.adjacentMines || unflaggedUnrevealed.length === 0) {
    return { board, hitMine: false, revealedCoords: [] };
  }

  const nextBoard = cloneBoard(board);
  const revealedCoords: Coord[] = [];
  let hitMine = false;

  for (const coord of unflaggedUnrevealed) {
    const cell = nextBoard[coord.row][coord.col];
    if (cell.isRevealed || cell.isFlagged) {
      continue;
    }

    if (cell.isMine) {
      cell.isRevealed = true;
      cell.isExploded = true;
      hitMine = true;
      revealedCoords.push({ row: coord.row, col: coord.col });
    } else {
      floodRevealSafeCell(nextBoard, coord.row, coord.col, revealedCoords);
    }
  }

  return {
    board: nextBoard,
    hitMine,
    revealedCoords,
  };
}

/**
 * 未開封セルの旗（フラグ）状態を切り替える
 */
export function toggleFlag(
  board: CellState[][],
  row: number,
  col: number,
): CellState[][] {
  const rows = board.length;
  const cols = board[0]?.length ?? 0;

  if (!isInBounds(rows, cols, row, col)) {
    return board;
  }

  if (board[row][col].isRevealed) {
    return board;
  }

  const nextBoard = cloneBoard(board);
  nextBoard[row][col].isFlagged = !nextBoard[row][col].isFlagged;
  return nextBoard;
}

/**
 * すべての非地雷セルが開封済み（勝利条件達成）かどうかを判定する
 */
export function checkWin(board: CellState[][]): boolean {
  if (board.length === 0 || (board[0]?.length ?? 0) === 0) {
    return false;
  }

  for (const rowCells of board) {
    for (const cell of rowCells) {
      if (!cell.isMine && !cell.isRevealed) {
        return false;
      }
    }
  }

  return true;
}

/**
 * 勝利確定時に、残っている未旗の地雷マスすべてへ自動で旗を立てた盤面を返す
 */
export function flagRemainingMines(board: CellState[][]): CellState[][] {
  const nextBoard = cloneBoard(board);
  for (const rowCells of nextBoard) {
    for (const cell of rowCells) {
      if (cell.isMine && !cell.isRevealed && !cell.isFlagged) {
        cell.isFlagged = true;
      }
    }
  }
  return nextBoard;
}

/**
 * 敗北確定時に、旗が立っていない全地雷を開封して表示用盤面を作成する
 * 正しい旗・誤って立てた旗はそのまま残し、UI 側で誤旗を判別できるようにする。
 */
export function revealAllMinesOnLoss(board: CellState[][]): CellState[][] {
  const nextBoard = cloneBoard(board);
  for (const rowCells of nextBoard) {
    for (const cell of rowCells) {
      if (cell.isMine && !cell.isFlagged) {
        cell.isRevealed = true;
      }
    }
  }
  return nextBoard;
}

/**
 * 同じ地雷配置のまま盤面を初期状態へ戻し、リトライ可能な状態にする
 * `isMine` と `adjacentMines` を保持し、`isRevealed` / `isFlagged` / `isExploded` を初期化する。
 */
export function resetBoardForRetry(board: CellState[][]): CellState[][] {
  return board.map((rowCells) =>
    rowCells.map((cell) => ({
      row: cell.row,
      col: cell.col,
      isMine: cell.isMine,
      adjacentMines: cell.adjacentMines,
      isRevealed: false,
      isFlagged: false,
    })),
  );
}

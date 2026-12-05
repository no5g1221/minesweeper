import type { CellState, Coord, HintResult } from '../types/game';
import { getNeighbors } from './board';

/**
 * 境界上の開封済み数字セルと、その周囲にある未確定マス情報をまとめた内部構造
 */
type FrontierClue = {
  /** 根拠となる数字セルの座標 */
  coord: Coord;
  /** 表示されている数字 */
  adjacentMines: number;
  /** 周囲に立っている旗の数 */
  flagCount: number;
  /** 残りの必要地雷数（adjacentMines - flagCount） */
  remainingMines: number;
  /** 未開封かつ未旗の隣接セル一覧 */
  unknownCoords: Coord[];
  /** 高速な集合演算用のキーセット（"row-col"） */
  unknownKeys: Set<string>;
};

/**
 * 座標から一意キー文字列を生成する
 */
function coordKey(coord: Coord): string {
  return `${coord.row}-${coord.col}`;
}

/**
 * 座標を 1 始まりの人間向け表記（例: 3行4列）へ整形する
 */
function formatCoord(coord: Coord): string {
  return `${coord.row + 1}行${coord.col + 1}列`;
}

/**
 * 2 つの青枠セル（A, B）の数字・残り必要地雷数の見え方を解説文用に整形する
 * すでに周囲に旗が立っている場合でも数値の整合が取れる表現を返す。
 */
function describeRemainingPair(clueA: FrontierClue, clueB: FrontierClue): string {
  if (clueA.flagCount === 0 && clueB.flagCount === 0) {
    return `青枠の数字「${clueA.adjacentMines}」と「${clueB.adjacentMines}」`;
  }
  return `青枠の2マス（残り地雷数 ${clueA.remainingMines} と ${clueB.remainingMines}）`;
}

/**
 * 現在の盤面状態を解析し、優先順位 ①〜⑥ に従って論理ヒントを 1 件返す
 *
 * 1. 見た目の論理矛盾チェック
 * 2. 誤旗ガード（ネタバレなしの自己探索方式）
 * 3. 基本確定（コード開け安全 / 全マス地雷）
 * 4. 減算・定石パターン解析（1-1 / 1-2 / 集合の引き算）
 * 5. 残り地雷数ロック
 * 6. 論理確定なし
 */
export function analyzeHint(board: CellState[][], totalMines: number): HintResult {
  const rows = board.length;
  const cols = board[0]?.length ?? 0;

  if (rows === 0 || cols === 0) {
    return {
      type: 'no_logic',
      title: '論理確定なし（二択フェーズ）',
      explanation:
        '現時点では論理だけで確定できるマスがありません。確率や残り地雷数から判断する局面です。',
      evidenceCells: [],
      targetCells: [],
    };
  }

  const clues: FrontierClue[] = [];
  const allUnknowns: Coord[] = [];
  let totalFlags = 0;
  let hasWrongFlag = false;

  // 盤面全体を走査し、矛盾チェック・誤旗検知・境界セル情報・全体未確定数を収集する
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const cell = board[r][c];

      if (!cell.isRevealed) {
        if (cell.isFlagged) {
          totalFlags += 1;
          if (!cell.isMine) {
            hasWrongFlag = true;
          }
        } else {
          allUnknowns.push({ row: r, col: c });
        }
        continue;
      }

      if (cell.isMine || cell.adjacentMines <= 0) {
        continue;
      }

      const neighbors = getNeighbors(rows, cols, r, c);
      let flagCount = 0;
      const unknownCoords: Coord[] = [];
      const unknownKeys = new Set<string>();

      for (const n of neighbors) {
        const neighbor = board[n.row][n.col];
        if (!neighbor.isRevealed) {
          if (neighbor.isFlagged) {
            flagCount += 1;
          } else {
            unknownCoords.push(n);
            unknownKeys.add(coordKey(n));
          }
        }
      }

      // ① 見た目の論理矛盾チェック（最優先）
      if (
        flagCount > cell.adjacentMines ||
        flagCount + unknownCoords.length < cell.adjacentMines
      ) {
        return {
          type: 'contradiction',
          title: '数字と旗の矛盾を検出',
          explanation:
            'この数字と周囲の旗の数が矛盾しています。周辺の旗の置き場所を見直してみてください。',
          evidenceCells: [{ row: r, col: c }],
          targetCells: [],
        };
      }

      if (unknownCoords.length > 0) {
        clues.push({
          coord: { row: r, col: c },
          adjacentMines: cell.adjacentMines,
          flagCount,
          remainingMines: cell.adjacentMines - flagCount,
          unknownCoords,
          unknownKeys,
        });
      }
    }
  }

  // ② 誤旗ガード（ネタバレなしの自己探索方式：場所や座標は一切特定しない）
  if (hasWrongFlag) {
    return {
      type: 'flag_mismatch',
      title: '旗の置き間違いがあります',
      explanation:
        '現在立てている旗の中に置き間違いが含まれています。答えは表示しませんが、立てた旗を順番に見直してみてください。',
      evidenceCells: [],
      targetCells: [],
    };
  }

  // ③ 基本確定（コード開け安全 / 全マス地雷）
  for (const clue of clues) {
    if (clue.remainingMines === 0) {
      return {
        type: 'basic_safe',
        title: 'コード開け確定',
        explanation: `青枠の「${clue.adjacentMines}」（${formatCoord(clue.coord)}）は周囲の旗がすべて揃っているため、緑枠のマスは安全に開けられます。`,
        evidenceCells: [clue.coord],
        targetCells: clue.unknownCoords,
        targetAction: 'safe',
      };
    }
  }

  for (const clue of clues) {
    if (clue.remainingMines === clue.unknownCoords.length) {
      return {
        type: 'basic_mine',
        title: '全マス地雷確定',
        explanation: `青枠の「${clue.adjacentMines}」（${formatCoord(clue.coord)}）の残り地雷数と未開封マス数が一致するため、橙枠のマスはすべて地雷です。`,
        evidenceCells: [clue.coord],
        targetCells: clue.unknownCoords,
        targetAction: 'mine',
      };
    }
  }

  // ④ 減算・定石パターン解析（1-1 / 1-2 / 集合の引き算）
  // 定石名がつくパターンや包含引き算を優先して採用するため、優先度付きで候補を選定する
  let bestPatternCandidate: { priority: number; result: HintResult } | null = null;

  const registerCandidate = (priority: number, result: HintResult) => {
    if (bestPatternCandidate === null || priority < bestPatternCandidate.priority) {
      bestPatternCandidate = { priority, result };
    }
  };

  for (let i = 0; i < clues.length; i += 1) {
    const clueA = clues[i];
    for (let j = 0; j < clues.length; j += 1) {
      if (i === j) continue;
      const clueB = clues[j];

      // 3×3 周囲同士が重なり得る距離（行差・列差ともに 2 以下）のみ対象にする
      if (
        Math.abs(clueA.coord.row - clueB.coord.row) > 2 ||
        Math.abs(clueA.coord.col - clueB.coord.col) > 2
      ) {
        continue;
      }

      let hasIntersection = false;
      const onlyA: Coord[] = [];
      const onlyB: Coord[] = [];

      for (const coord of clueA.unknownCoords) {
        if (clueB.unknownKeys.has(coordKey(coord))) {
          hasIntersection = true;
        } else {
          onlyA.push(coord);
        }
      }

      if (!hasIntersection) {
        continue;
      }

      for (const coord of clueB.unknownCoords) {
        if (!clueA.unknownKeys.has(coordKey(coord))) {
          onlyB.push(coord);
        }
      }

      const diff = clueB.remainingMines - clueA.remainingMines;

      // ケース A（包含・引き算）: U(A) ⊂ U(B) となる場合
      if (onlyA.length === 0 && onlyB.length > 0) {
        if (diff === 0) {
          const is11 = clueA.remainingMines === 1 && clueB.remainingMines === 1;
          registerCandidate(is11 ? 1 : 3, {
            type: is11 ? 'pattern_1_1' : 'subset_safe',
            title: is11 ? '1-1の定石（安全確定）' : '引き算の定石（安全確定）',
            explanation: `${describeRemainingPair(clueA, clueB)}の差が0のため、共通外の緑枠マスはすべて安全です。`,
            evidenceCells: [clueA.coord, clueB.coord],
            targetCells: onlyB,
            targetAction: 'safe',
          });
        } else if (diff === onlyB.length) {
          const is12 =
            clueA.remainingMines === 1 &&
            clueB.remainingMines === 2 &&
            onlyB.length === 1;
          registerCandidate(is12 ? 2 : 4, {
            type: is12 ? 'pattern_1_2' : 'subset_mine',
            title: is12 ? '1-2の定石（地雷確定）' : '引き算の定石（地雷確定）',
            explanation: `${describeRemainingPair(clueA, clueB)}の差（${diff}個）が共通外のマス数と一致するため、橙枠はすべて地雷です。`,
            evidenceCells: [clueA.coord, clueB.coord],
            targetCells: onlyB,
            targetAction: 'mine',
          });
        }
        continue;
      }

      // ケース B（部分重複の差分から同時確定）: onlyA と onlyB が両方非空のとき
      if (onlyA.length > 0 && onlyB.length > 0 && diff === onlyB.length) {
        const is12 = clueA.remainingMines === 1 && clueB.remainingMines === 2;
        registerCandidate(is12 ? 5 : 6, {
          type: is12 ? 'pattern_1_2' : 'subset_mine',
          title: is12 ? '1-2の定石（地雷確定）' : '引き算の定石（地雷確定）',
          explanation: `${describeRemainingPair(clueA, clueB)}の差（${diff}個）から、${clueB.coord.row + 1}行${clueB.coord.col + 1}列側だけに飛び出た橙枠マスは確実に地雷です。`,
          evidenceCells: [clueA.coord, clueB.coord],
          targetCells: onlyB,
          targetAction: 'mine',
        });
      }
    }
  }

  if (bestPatternCandidate !== null) {
    return (bestPatternCandidate as { priority: number; result: HintResult }).result;
  }

  // ⑤ 残り地雷数ロック
  const remainingTotalMines = totalMines - totalFlags;
  if (remainingTotalMines === 0 && allUnknowns.length > 0) {
    return {
      type: 'remaining_mines',
      title: '残り地雷数から安全確定',
      explanation:
        '残りの地雷数が0個のため、盤面に残っている未開封マスはすべて安全に開けられます。',
      evidenceCells: [],
      targetCells: allUnknowns,
      targetAction: 'safe',
    };
  }

  if (remainingTotalMines === allUnknowns.length && allUnknowns.length > 0) {
    return {
      type: 'remaining_mines',
      title: '残り地雷数から地雷確定',
      explanation: `残りの地雷数（${remainingTotalMines}個）と未開封マス数が一致するため、残りのマスはすべて地雷です。`,
      evidenceCells: [],
      targetCells: allUnknowns,
      targetAction: 'mine',
    };
  }

  // ⑥ 論理確定なし
  return {
    type: 'no_logic',
    title: '論理確定なし（二択フェーズ）',
    explanation:
      '現時点では論理だけで確定できるマスがありません。確率や残り地雷数から判断する局面です。',
    evidenceCells: [],
    targetCells: [],
  };
}

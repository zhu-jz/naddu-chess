import type {
  BoardMap,
  CastlingRights,
  ClockMode,
  Color,
  GameResultCode,
  MoveRecord,
  PieceChar,
  PieceType,
  PositionState,
  Square,
  StrengthOption,
  TimeControl,
} from './types';

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
export const RANKS = [8, 7, 6, 5, 4, 3, 2, 1] as const;

export const LOW_TIME_THRESHOLD_MS = 20_000;

export const TIME_PRESETS: TimeControl[] = [
  { id: '1+0', label: '1+0', category: 'Bullet', mode: 'fischer', initialMs: 60_000, incrementMs: 0 },
  { id: '1+1', label: '1+1', category: 'Bullet', mode: 'fischer', initialMs: 60_000, incrementMs: 1_000 },
  { id: '2+1', label: '2+1', category: 'Bullet', mode: 'fischer', initialMs: 120_000, incrementMs: 1_000 },
  { id: '3+0', label: '3+0', category: 'Blitz', mode: 'fischer', initialMs: 180_000, incrementMs: 0 },
  { id: '3+2', label: '3+2', category: 'Blitz', mode: 'fischer', initialMs: 180_000, incrementMs: 2_000 },
  { id: '5+0', label: '5+0', category: 'Blitz', mode: 'fischer', initialMs: 300_000, incrementMs: 0 },
  { id: '5+3', label: '5+3', category: 'Blitz', mode: 'fischer', initialMs: 300_000, incrementMs: 3_000 },
  { id: '10+0', label: '10+0', category: 'Rapid', mode: 'fischer', initialMs: 600_000, incrementMs: 0 },
  { id: '10+5', label: '10+5', category: 'Rapid', mode: 'fischer', initialMs: 600_000, incrementMs: 5_000 },
  { id: '15+10', label: '15+10', category: 'Rapid', mode: 'fischer', initialMs: 900_000, incrementMs: 10_000 },
  { id: '30+0', label: '30+0', category: 'Classical', mode: 'fischer', initialMs: 1_800_000, incrementMs: 0 },
];

export const STRENGTH_OPTIONS: StrengthOption[] = [
  {
    id: 'full',
    label: 'Full Clock',
    summary: 'Naddu manages its own UCI time budget',
    uciLimit: 'clock',
  },
  {
    id: 'club',
    label: 'Club',
    summary: '25,000 nodes per move',
    uciLimit: 'nodes 25000',
  },
  {
    id: 'casual',
    label: 'Casual',
    summary: '1,500 nodes per move',
    uciLimit: 'nodes 1500',
  },
  {
    id: 'novice',
    label: 'Novice',
    summary: '1-ply search',
    uciLimit: 'depth 1',
  },
];

export const PIECE_VALUES: Record<PieceType, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

export function buildCustomTimeControl(
  mode: ClockMode,
  minutes: number,
  incrementSec: number,
  movetimeSec: number,
): TimeControl {
  if (mode === 'movetime') {
    const clampedSec = Math.max(1, Math.min(300, Math.round(movetimeSec)));
    return {
      id: 'custom',
      label: `${clampedSec}s / move`,
      category: 'Custom',
      mode: 'movetime',
      initialMs: clampedSec * 1000,
      incrementMs: 0,
      movetimeMs: clampedSec * 1000,
    };
  }
  const clampedMin = Math.max(0.5, Math.min(180, Math.round(minutes * 2) / 2));
  const clampedInc = Math.max(0, Math.min(120, Math.round(incrementSec)));
  const minText = Number.isInteger(clampedMin) ? String(clampedMin) : clampedMin.toFixed(1);
  return {
    id: 'custom',
    label: `${minText}+${clampedInc}`,
    category: 'Custom',
    mode: 'fischer',
    initialMs: Math.round(clampedMin * 60_000),
    incrementMs: clampedInc * 1000,
  };
}

export function pieceColor(piece: PieceChar): Color {
  return piece === piece.toUpperCase() ? 'w' : 'b';
}

export function pieceType(piece: PieceChar): PieceType {
  return piece.toLowerCase() as PieceType;
}

export function oppositeColor(color: Color): Color {
  return color === 'w' ? 'b' : 'w';
}

export function squareCoords(sq: Square): { file: number; rank: number } {
  return {
    file: sq.charCodeAt(0) - 97,
    rank: Number(sq[1]),
  };
}

export function coordsToSquare(file: number, rank: number): Square | null {
  if (file < 0 || file > 7 || rank < 1 || rank > 8) return null;
  return `${FILES[file]}${rank}`;
}

export function parseFen(fen: string): PositionState {
  const parts = fen.trim().split(/\s+/);
  const rows = (parts[0] || '').split('/');
  const board: BoardMap = {};

  for (let rIdx = 0; rIdx < 8; rIdx++) {
    const row = rows[rIdx] || '';
    const rank = 8 - rIdx;
    let file = 0;
    for (const ch of row) {
      if (ch >= '1' && ch <= '8') {
        file += Number(ch);
      } else if ('KQRBNPkqrbnp'.includes(ch)) {
        const sq = coordsToSquare(file, rank);
        if (sq) board[sq] = ch as PieceChar;
        file += 1;
      }
    }
  }

  const turn: Color = parts[1] === 'b' ? 'b' : 'w';
  const rightsStr = parts[2] || '-';
  const castling: CastlingRights = {
    K: rightsStr.includes('K'),
    Q: rightsStr.includes('Q'),
    k: rightsStr.includes('k'),
    q: rightsStr.includes('q'),
  };
  const epSquare = parts[3] && parts[3] !== '-' ? parts[3] : null;
  const halfmoveClock = Number.isFinite(Number(parts[4])) ? Number(parts[4]) : 0;
  const fullmoveNumber = Number.isFinite(Number(parts[5])) && Number(parts[5]) > 0 ? Number(parts[5]) : 1;

  return { board, turn, castling, epSquare, halfmoveClock, fullmoveNumber };
}

export function toFen(state: PositionState): string {
  const ranks: string[] = [];
  for (let rank = 8; rank >= 1; rank--) {
    let row = '';
    let empty = 0;
    for (let file = 0; file < 8; file++) {
      const sq = `${FILES[file]}${rank}`;
      const piece = state.board[sq];
      if (piece) {
        if (empty > 0) {
          row += String(empty);
          empty = 0;
        }
        row += piece;
      } else {
        empty += 1;
      }
    }
    if (empty > 0) row += String(empty);
    ranks.push(row);
  }

  const rights =
    (state.castling.K ? 'K' : '') +
    (state.castling.Q ? 'Q' : '') +
    (state.castling.k ? 'k' : '') +
    (state.castling.q ? 'q' : '');

  return `${ranks.join('/')} ${state.turn} ${rights || '-'} ${state.epSquare || '-'} ${state.halfmoveClock} ${state.fullmoveNumber}`;
}

export function repetitionKey(state: PositionState): string {
  const fenParts = toFen(state).split(' ');
  return `${fenParts[0]} ${fenParts[1]} ${fenParts[2]} ${fenParts[3]}`;
}

export function findKingSquare(board: BoardMap, color: Color): Square | null {
  const target: PieceChar = color === 'w' ? 'K' : 'k';
  for (const [sq, piece] of Object.entries(board)) {
    if (piece === target) return sq;
  }
  return null;
}

export function isSquareAttackedBy(board: BoardMap, targetSq: Square, attacker: Color): boolean {
  const { file: tf, rank: tr } = squareCoords(targetSq);

  // Pawn attacks
  const pawnRank = attacker === 'w' ? tr - 1 : tr + 1;
  const enemyPawn: PieceChar = attacker === 'w' ? 'P' : 'p';
  for (const df of [-1, 1]) {
    const sq = coordsToSquare(tf + df, pawnRank);
    if (sq && board[sq] === enemyPawn) return true;
  }

  // Knight attacks
  const enemyKnight: PieceChar = attacker === 'w' ? 'N' : 'n';
  const knightOffsets = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  for (const [df, dr] of knightOffsets) {
    const sq = coordsToSquare(tf + df, tr + dr);
    if (sq && board[sq] === enemyKnight) return true;
  }

  // King attacks
  const enemyKing: PieceChar = attacker === 'w' ? 'K' : 'k';
  for (let df = -1; df <= 1; df++) {
    for (let dr = -1; dr <= 1; dr++) {
      if (df === 0 && dr === 0) continue;
      const sq = coordsToSquare(tf + df, tr + dr);
      if (sq && board[sq] === enemyKing) return true;
    }
  }

  // Sliding attacks: rook/queen (orthogonal) and bishop/queen (diagonal)
  const enemyRook: PieceChar = attacker === 'w' ? 'R' : 'r';
  const enemyBishop: PieceChar = attacker === 'w' ? 'B' : 'b';
  const enemyQueen: PieceChar = attacker === 'w' ? 'Q' : 'q';

  const orthoDirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const [df, dr] of orthoDirs) {
    let f = tf + df;
    let r = tr + dr;
    while (f >= 0 && f <= 7 && r >= 1 && r <= 8) {
      const sq = `${FILES[f]}${r}`;
      const p = board[sq];
      if (p) {
        if (p === enemyRook || p === enemyQueen) return true;
        break;
      }
      f += df;
      r += dr;
    }
  }

  const diagDirs = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  for (const [df, dr] of diagDirs) {
    let f = tf + df;
    let r = tr + dr;
    while (f >= 0 && f <= 7 && r >= 1 && r <= 8) {
      const sq = `${FILES[f]}${r}`;
      const p = board[sq];
      if (p) {
        if (p === enemyBishop || p === enemyQueen) return true;
        break;
      }
      f += df;
      r += dr;
    }
  }

  return false;
}

export function isKingInCheck(board: BoardMap, color: Color): boolean {
  const kingSq = findKingSquare(board, color);
  if (!kingSq) return false;
  return isSquareAttackedBy(board, kingSq, oppositeColor(color));
}

export interface AppliedMoveResult {
  nextState: PositionState;
  piece: PieceChar;
  captured?: PieceChar;
  promotion?: PieceType;
  isCastle?: 'K' | 'Q';
  isCheck: boolean;
  san: string;
}

export function applyUciMove(
  state: PositionState,
  uci: string,
  legalMoves: string[] = [],
  isCheckmateAfter = false,
): AppliedMoveResult {
  const from = uci.slice(0, 2);
  const to = uci.slice(2, 4);
  const promo = (uci[4]?.toLowerCase() as PieceType | undefined) || undefined;
  const piece = state.board[from];
  if (!piece) {
    throw new Error(`No piece at ${from} for move ${uci}`);
  }

  const color = pieceColor(piece);
  const type = pieceType(piece);
  const nextBoard: BoardMap = { ...state.board };
  const nextCastling: CastlingRights = { ...state.castling };

  let captured: PieceChar | undefined = nextBoard[to];
  let isCastle: 'K' | 'Q' | undefined;

  // En passant capture
  if (type === 'p' && !captured && from[0] !== to[0]) {
    const epCapturedSq = `${to[0]}${from[1]}`;
    if (nextBoard[epCapturedSq]) {
      captured = nextBoard[epCapturedSq];
      delete nextBoard[epCapturedSq];
    }
  }

  // Castling rook shift
  if (type === 'k') {
    if (from === 'e1' && to === 'g1') {
      isCastle = 'K';
      nextBoard.f1 = nextBoard.h1;
      delete nextBoard.h1;
    } else if (from === 'e1' && to === 'c1') {
      isCastle = 'Q';
      nextBoard.d1 = nextBoard.a1;
      delete nextBoard.a1;
    } else if (from === 'e8' && to === 'g8') {
      isCastle = 'K';
      nextBoard.f8 = nextBoard.h8;
      delete nextBoard.h8;
    } else if (from === 'e8' && to === 'c8') {
      isCastle = 'Q';
      nextBoard.d8 = nextBoard.a8;
      delete nextBoard.a8;
    }
  }

  delete nextBoard[from];
  if (promo) {
    nextBoard[to] = (color === 'w' ? promo.toUpperCase() : promo.toLowerCase()) as PieceChar;
  } else {
    nextBoard[to] = piece;
  }

  // Update castling rights
  if (from === 'e1' || to === 'e1') {
    nextCastling.K = false;
    nextCastling.Q = false;
  }
  if (from === 'e8' || to === 'e8') {
    nextCastling.k = false;
    nextCastling.q = false;
  }
  if (from === 'h1' || to === 'h1') nextCastling.K = false;
  if (from === 'a1' || to === 'a1') nextCastling.Q = false;
  if (from === 'h8' || to === 'h8') nextCastling.k = false;
  if (from === 'a8' || to === 'a8') nextCastling.q = false;

  // En passant target square
  let epSquare: Square | null = null;
  if (type === 'p') {
    const fromRank = Number(from[1]);
    const toRank = Number(to[1]);
    if (Math.abs(toRank - fromRank) === 2) {
      epSquare = `${from[0]}${(fromRank + toRank) / 2}`;
    }
  }

  const nextTurn = oppositeColor(color);
  const halfmoveClock = type === 'p' || captured ? 0 : state.halfmoveClock + 1;
  const fullmoveNumber = color === 'b' ? state.fullmoveNumber + 1 : state.fullmoveNumber;

  const nextState: PositionState = {
    board: nextBoard,
    turn: nextTurn,
    castling: nextCastling,
    epSquare,
    halfmoveClock,
    fullmoveNumber,
  };

  const isCheck = isKingInCheck(nextBoard, nextTurn);
  const san = formatSan(state, uci, legalMoves, {
    piece,
    captured,
    promotion: promo,
    isCastle,
    isCheck,
    isCheckmate: isCheckmateAfter,
  });

  return {
    nextState,
    piece,
    captured,
    promotion: promo,
    isCastle,
    isCheck,
    san,
  };
}

function formatSan(
  prevState: PositionState,
  uci: string,
  legalMoves: string[],
  meta: {
    piece: PieceChar;
    captured?: PieceChar;
    promotion?: PieceType;
    isCastle?: 'K' | 'Q';
    isCheck: boolean;
    isCheckmate: boolean;
  },
): string {
  const suffix = meta.isCheckmate ? '#' : meta.isCheck ? '+' : '';
  if (meta.isCastle === 'K') return `O-O${suffix}`;
  if (meta.isCastle === 'Q') return `O-O-O${suffix}`;

  const from = uci.slice(0, 2);
  const to = uci.slice(2, 4);
  const type = pieceType(meta.piece);
  const captureMark = meta.captured ? 'x' : '';
  const promoMark = meta.promotion ? `=${meta.promotion.toUpperCase()}` : '';

  if (type === 'p') {
    const prefix = meta.captured ? from[0] : '';
    return `${prefix}${captureMark}${to}${promoMark}${suffix}`;
  }

  const pieceLetter = type.toUpperCase();
  // Find other legal moves with the same piece type targeting the same destination square
  const rivals = legalMoves.filter((m) => {
    if (m.slice(0, 4) === uci.slice(0, 4)) return false;
    if (m.slice(2, 4) !== to) return false;
    const otherPiece = prevState.board[m.slice(0, 2)];
    return otherPiece === meta.piece;
  });

  let disambig = '';
  if (rivals.length > 0) {
    const sameFile = rivals.some((m) => m[0] === from[0]);
    const sameRank = rivals.some((m) => m[1] === from[1]);
    if (!sameFile) {
      disambig = from[0];
    } else if (!sameRank) {
      disambig = from[1];
    } else {
      disambig = from;
    }
  }

  return `${pieceLetter}${disambig}${captureMark}${to}${promoMark}${suffix}`;
}

export function getCapturedAndMaterial(board: BoardMap): {
  capturedByWhite: PieceType[];
  capturedByBlack: PieceType[];
  whiteAdvantage: number;
} {
  const initialCounts: Record<PieceType, number> = { q: 1, r: 2, b: 2, n: 2, p: 8, k: 1 };
  const currentWhite: Record<PieceType, number> = { q: 0, r: 0, b: 0, n: 0, p: 0, k: 0 };
  const currentBlack: Record<PieceType, number> = { q: 0, r: 0, b: 0, n: 0, p: 0, k: 0 };

  let whiteMat = 0;
  let blackMat = 0;

  for (const piece of Object.values(board)) {
    const t = pieceType(piece);
    if (pieceColor(piece) === 'w') {
      currentWhite[t] += 1;
      whiteMat += PIECE_VALUES[t];
    } else {
      currentBlack[t] += 1;
      blackMat += PIECE_VALUES[t];
    }
  }

  const order: PieceType[] = ['q', 'r', 'b', 'n', 'p'];
  const capturedByWhite: PieceType[] = [];
  const capturedByBlack: PieceType[] = [];

  for (const t of order) {
    const missingBlack = Math.max(0, initialCounts[t] - currentBlack[t]);
    for (let i = 0; i < missingBlack; i++) capturedByWhite.push(t);

    const missingWhite = Math.max(0, initialCounts[t] - currentWhite[t]);
    for (let i = 0; i < missingWhite; i++) capturedByBlack.push(t);
  }

  return {
    capturedByWhite,
    capturedByBlack,
    whiteAdvantage: whiteMat - blackMat,
  };
}

export function hasSufficientMatingMaterial(board: BoardMap, side: Color): boolean {
  let bishops = 0;
  let knights = 0;
  for (const piece of Object.values(board)) {
    if (pieceColor(piece) !== side) continue;
    const t = pieceType(piece);
    if (t === 'p' || t === 'q' || t === 'r') return true;
    if (t === 'b') bishops += 1;
    if (t === 'n') knights += 1;
  }
  if (bishops >= 2) return true;
  if (bishops >= 1 && knights >= 1) return true;
  if (knights >= 2) return true; // Theoretically mateable with help
  return false;
}

export function isInsufficientMaterialDraw(board: BoardMap): boolean {
  const minors: { color: Color; type: PieceType; squareColor: number }[] = [];
  for (const [sq, piece] of Object.entries(board)) {
    const t = pieceType(piece);
    if (t === 'k') continue;
    if (t === 'p' || t === 'q' || t === 'r') return false;
    const { file, rank } = squareCoords(sq);
    minors.push({ color: pieceColor(piece), type: t, squareColor: (file + rank) % 2 });
  }
  if (minors.length <= 1) return true; // K vs K, K+B vs K, K+N vs K
  if (
    minors.length === 2 &&
    minors[0].type === 'b' &&
    minors[1].type === 'b' &&
    minors[0].color !== minors[1].color &&
    minors[0].squareColor === minors[1].squareColor
  ) {
    return true;
  }
  return false;
}

export function formatClockMs(ms: number): string {
  const clamped = Math.max(0, ms);
  if (clamped < LOW_TIME_THRESHOLD_MS) {
    const totalTenths = Math.floor(clamped / 100);
    const tenths = totalTenths % 10;
    const secs = Math.floor(totalTenths / 10);
    const mins = Math.floor(secs / 60);
    const remSecs = secs % 60;
    return `${mins}:${String(remSecs).padStart(2, '0')}.${tenths}`;
  }
  const totalSeconds = Math.ceil(clamped / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function applyClockMoveCompletion(
  remainingMs: number,
  elapsedMs: number,
  timeControl: TimeControl,
): { nextMs: number; flagged: boolean } {
  const afterElapsed = Math.max(0, remainingMs - Math.max(0, elapsedMs));
  if (afterElapsed <= 0) {
    return { nextMs: 0, flagged: true };
  }
  if (timeControl.mode === 'movetime') {
    return { nextMs: timeControl.movetimeMs ?? timeControl.initialMs, flagged: false };
  }
  return { nextMs: afterElapsed + timeControl.incrementMs, flagged: false };
}

export function isPromotionMove(board: BoardMap, from: Square, to: Square, legalMoves: string[]): boolean {
  const piece = board[from];
  if (!piece || pieceType(piece) !== 'p') return false;
  const prefix = `${from}${to}`;
  return legalMoves.some((m) => m.length === 5 && m.startsWith(prefix));
}

export function getLegalTargetsFrom(from: Square, legalMoves: string[]): Square[] {
  const targets = new Set<Square>();
  for (const m of legalMoves) {
    if (m.startsWith(from)) {
      targets.add(m.slice(2, 4));
    }
  }
  return Array.from(targets);
}

export function buildPgn(params: {
  whiteName: string;
  blackName: string;
  timeControl: TimeControl;
  moves: MoveRecord[];
  result?: GameResultCode;
}): string {
  const date = new Date();
  const dateStr = `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, '0')}.${String(date.getDate()).padStart(2, '0')}`;
  const tcHeader =
    params.timeControl.mode === 'movetime'
      ? `${Math.round((params.timeControl.movetimeMs ?? params.timeControl.initialMs) / 1000)}s/move`
      : `${Math.round(params.timeControl.initialMs / 1000)}+${Math.round(params.timeControl.incrementMs / 1000)}`;
  const res = params.result ?? '*';

  const headers = [
    `[Event "Naddu Timed Match"]`,
    `[Site "Local Browser"]`,
    `[Date "${dateStr}"]`,
    `[White "${params.whiteName}"]`,
    `[Black "${params.blackName}"]`,
    `[TimeControl "${tcHeader}"]`,
    `[Result "${res}"]`,
  ];

  const moveTokens: string[] = [];
  for (let i = 0; i < params.moves.length; i++) {
    const rec = params.moves[i];
    if (i % 2 === 0) {
      moveTokens.push(`${Math.floor(i / 2) + 1}. ${rec.san}`);
    } else {
      moveTokens.push(rec.san);
    }
  }
  if (params.result) moveTokens.push(params.result);

  return `${headers.join('\n')}\n\n${moveTokens.join(' ')}`;
}

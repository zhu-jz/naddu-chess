export type Color = 'w' | 'b';

export type PieceType = 'k' | 'q' | 'r' | 'b' | 'n' | 'p';

export type PieceChar =
  | 'K'
  | 'Q'
  | 'R'
  | 'B'
  | 'N'
  | 'P'
  | 'k'
  | 'q'
  | 'r'
  | 'b'
  | 'n'
  | 'p';

export type Square = string; // e.g. 'e4'

export type BoardMap = Record<Square, PieceChar>;

export type TimeCategory = 'Bullet' | 'Blitz' | 'Rapid' | 'Classical' | 'Custom';

export type ClockMode = 'fischer' | 'movetime';

export interface TimeControl {
  id: string;
  label: string;
  category: TimeCategory;
  mode: ClockMode;
  initialMs: number;
  incrementMs: number;
  movetimeMs?: number;
}

export type StrengthId = 'full' | 'club' | 'casual' | 'novice';

export interface StrengthOption {
  id: StrengthId;
  label: string;
  summary: string;
  uciLimit: 'clock' | 'nodes 25000' | 'nodes 1500' | 'depth 1';
}

export type SideChoice = 'w' | 'b' | 'random' | 'watch';

export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export interface CastlingRights {
  K: boolean;
  Q: boolean;
  k: boolean;
  q: boolean;
}

export interface PositionState {
  board: BoardMap;
  turn: Color;
  castling: CastlingRights;
  epSquare: Square | null;
  halfmoveClock: number;
  fullmoveNumber: number;
}

export interface MoveRecord {
  ply: number;
  uci: string;
  san: string;
  color: Color;
  from: Square;
  to: Square;
  piece: PieceChar;
  captured?: PieceChar;
  promotion?: PieceType;
  isCastle?: 'K' | 'Q';
  isCheck?: boolean;
  isCheckmate?: boolean;
  fenAfter: string;
  boardAfter: BoardMap;
  clockAfterMs: number;
}

export interface EngineInfo {
  depth: number;
  seldepth?: number;
  scoreType: 'cp' | 'mate';
  scoreValue: number; // Always from White's perspective once normalized
  nodes: number;
  nps: number;
  timeMs: number;
  pv: string[];
}

export type GameResultCode = '1-0' | '0-1' | '1/2-1/2';

export interface GameOutcome {
  result: GameResultCode;
  winner: Color | 'draw';
  reason: string;
  headline: string;
  movesPlayed: number;
  whiteTimeMs: number;
  blackTimeMs: number;
  timeControlLabel: string;
  strengthLabel: string;
}

export interface CategoryRecord {
  wins: number;
  draws: number;
  losses: number;
}

export interface StoredPreferences {
  timeControlId: string;
  customMinutes: number;
  customIncrementSec: number;
  customMode: ClockMode;
  customMovetimeSec: number;
  sideChoice: SideChoice;
  strengthId: StrengthId;
  soundEnabled: boolean;
  showEvalBar: boolean;
  records: Record<TimeCategory, CategoryRecord>;
}

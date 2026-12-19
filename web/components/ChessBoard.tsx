import { useMemo, useState } from 'react';
import {
  FILES,
  RANKS,
  findKingSquare,
  getLegalTargetsFrom,
  isKingInCheck,
  isPromotionMove,
  pieceColor,
  pieceType,
} from '../chess/rules';
import type { BoardMap, Color, EngineInfo, PieceChar, PieceType, Square } from '../chess/types';
import { ChessPieceSvg } from './ChessPieces';

interface ChessBoardProps {
  board: BoardMap;
  turn: Color;
  orientation: Color;
  legalMoves: string[];
  canInteract: boolean;
  lastMove?: { from: Square; to: Square } | null;
  onMove: (uci: string) => void;
  showEvalBar: boolean;
  engineInfo: EngineInfo | null;
}

const PIECE_NAMES: Record<PieceType, string> = {
  k: 'King',
  q: 'Queen',
  r: 'Rook',
  b: 'Bishop',
  n: 'Knight',
  p: 'Pawn',
};

function computeEvalWhitePercent(info: EngineInfo | null): { percent: number; label: string } {
  if (!info) return { percent: 50, label: '0.0' };
  if (info.scoreType === 'mate') {
    const absM = Math.abs(info.scoreValue);
    return {
      percent: info.scoreValue > 0 ? 97 : 3,
      label: `M${absM}`,
    };
  }
  const pawns = info.scoreValue / 100;
  // Smooth sigmoid-like mapping so +-6 pawns fills cleanly without slamming on +-1
  const clamped = Math.max(-10, Math.min(10, pawns));
  const percent = 50 + (50 * (2 / (1 + Math.exp(-0.42 * clamped)) - 1));
  const absPawns = Math.abs(pawns);
  const label = absPawns >= 10 ? `${Math.round(absPawns)}` : absPawns.toFixed(1);
  return {
    percent: Math.max(4, Math.min(96, percent)),
    label,
  };
}

export function ChessBoard({
  board,
  turn,
  orientation,
  legalMoves,
  canInteract,
  lastMove,
  onMove,
  showEvalBar,
  engineInfo,
}: ChessBoardProps) {
  const [selected, setSelected] = useState<Square | null>(null);
  const [dragFrom, setDragFrom] = useState<Square | null>(null);
  const [pendingPromo, setPendingPromo] = useState<{ from: Square; to: Square; color: Color } | null>(null);

  const orderedRanks = useMemo(
    () => (orientation === 'w' ? [...RANKS] : [...RANKS].reverse()),
    [orientation],
  );
  const orderedFiles = useMemo(
    () => (orientation === 'w' ? [...FILES] : [...FILES].reverse()),
    [orientation],
  );

  const activeOrigin = dragFrom || selected;
  const legalTargets = useMemo(
    () => (activeOrigin && canInteract ? new Set(getLegalTargetsFrom(activeOrigin, legalMoves)) : new Set<Square>()),
    [activeOrigin, canInteract, legalMoves],
  );

  const checkedKingSq = useMemo(() => {
    if (isKingInCheck(board, turn)) {
      return findKingSquare(board, turn);
    }
    return null;
  }, [board, turn]);

  const evalDisplay = useMemo(() => computeEvalWhitePercent(engineInfo), [engineInfo]);

  const attemptMove = (from: Square, to: Square) => {
    if (!canInteract) return false;
    if (isPromotionMove(board, from, to, legalMoves)) {
      const piece = board[from];
      setPendingPromo({ from, to, color: piece ? pieceColor(piece) : turn });
      setSelected(null);
      setDragFrom(null);
      return true;
    }
    const candidate = `${from}${to}`;
    if (legalMoves.includes(candidate)) {
      setSelected(null);
      setDragFrom(null);
      setPendingPromo(null);
      onMove(candidate);
      return true;
    }
    return false;
  };

  const handleSquareClick = (sq: Square) => {
    if (pendingPromo) {
      setPendingPromo(null);
      return;
    }
    if (!canInteract) return;

    if (selected && selected !== sq) {
      if (attemptMove(selected, sq)) return;
    }

    const piece = board[sq];
    if (piece && pieceColor(piece) === turn && getLegalTargetsFrom(sq, legalMoves).length > 0) {
      setSelected(selected === sq ? null : sq);
    } else {
      setSelected(null);
    }
  };

  const handlePromotionPick = (promoType: 'q' | 'r' | 'b' | 'n') => {
    if (!pendingPromo) return;
    const uci = `${pendingPromo.from}${pendingPromo.to}${promoType}`;
    setPendingPromo(null);
    setSelected(null);
    onMove(uci);
  };

  return (
    <div className="flex items-stretch gap-3 w-full max-w-[min(92vw,680px)] lg:max-w-[min(66vh,640px)] mx-auto select-none">
      {showEvalBar && (
        <div
          className="relative w-7 sm:w-8 rounded-md overflow-hidden border border-[#3a332c] bg-[#1e1a17] shrink-0 flex flex-col justify-between"
          aria-label={`Engine evaluation ${evalDisplay.label}`}
          title={`Evaluation: ${evalDisplay.label}`}
        >
          <div
            className="absolute inset-x-0 bottom-0 bg-[#ede4d3] transition-[height] duration-300 ease-out"
            style={{
              height: `${orientation === 'w' ? evalDisplay.percent : 100 - evalDisplay.percent}%`,
            }}
          />
          <span
            className={`relative z-10 text-[10px] font-mono tabular-nums tracking-tighter font-semibold text-center pt-1.5 leading-none ${
              (orientation === 'w' ? evalDisplay.percent > 85 : evalDisplay.percent < 15)
                ? 'text-[#1b1714]'
                : 'text-[#e9e0d2]'
            }`}
          >
            {evalDisplay.percent < 50 ? evalDisplay.label : ''}
          </span>
          <span
            className={`relative z-10 text-[10px] font-mono tabular-nums tracking-tighter font-semibold text-center pb-1.5 leading-none ${
              (orientation === 'w' ? evalDisplay.percent > 15 : evalDisplay.percent < 85)
                ? 'text-[#1b1714]'
                : 'text-[#e9e0d2]'
            }`}
          >
            {evalDisplay.percent >= 50 ? evalDisplay.label : ''}
          </span>
        </div>
      )}

      <div
        className="relative flex-1 aspect-square rounded-lg overflow-hidden border-2 border-[#3d342b] shadow-[0_18px_48px_rgba(0,0,0,0.5)]"
        data-testid="chess-board"
      >
        <div className="grid grid-cols-8 grid-rows-8 w-full h-full">
          {orderedRanks.map((rank, rIdx) =>
            orderedFiles.map((file, fIdx) => {
              const sq = `${file}${rank}`;
              const fileNum = file.charCodeAt(0) - 97;
              const isLight = (fileNum + rank) % 2 === 1;
              const piece = board[sq];
              const isSelected = selected === sq;
              const isLast = lastMove && (lastMove.from === sq || lastMove.to === sq);
              const isTarget = legalTargets.has(sq);
              const isChecked = checkedKingSq === sq;
              const isMovablePiece = Boolean(
                canInteract && piece && pieceColor(piece) === turn && getLegalTargetsFrom(sq, legalMoves).length > 0,
              );

              const bgClass = isSelected
                ? 'bg-[#d89b3c]'
                : isLast
                  ? isLight
                    ? 'bg-[#e6cf8b]'
                    : 'bg-[#b7954a]'
                  : isLight
                    ? 'bg-[#eadcc6]'
                    : 'bg-[#9b714d]';

              const pieceDesc = piece
                ? `${pieceColor(piece) === 'w' ? 'White' : 'Black'} ${PIECE_NAMES[pieceType(piece)]}`
                : 'empty';

              return (
                <button
                  key={sq}
                  type="button"
                  data-square={sq}
                  aria-label={`${sq} ${pieceDesc}`}
                  onClick={() => handleSquareClick(sq)}
                  onDragOver={(e) => {
                    if (canInteract && dragFrom) e.preventDefault();
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragFrom && dragFrom !== sq) {
                      attemptMove(dragFrom, sq);
                    }
                    setDragFrom(null);
                  }}
                  className={`relative flex items-center justify-center p-0 border-0 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#f5ecd8] transition-colors duration-100 ${bgClass} ${
                    isMovablePiece || isTarget ? 'cursor-pointer' : 'cursor-default'
                  }`}
                >
                  {isChecked && (
                    <span
                      className="absolute inset-0 pointer-events-none"
                      style={{
                        background:
                          'radial-gradient(circle, rgba(220,38,38,0.75) 0%, rgba(185,28,28,0.45) 55%, rgba(185,28,28,0) 80%)',
                      }}
                    />
                  )}

                  {/* Rank coordinate on left column */}
                  {fIdx === 0 && (
                    <span
                      aria-hidden="true"
                      className={`absolute top-0.5 left-1 text-[10px] sm:text-[11px] font-mono font-semibold leading-none pointer-events-none ${
                        isLight ? 'text-[#7f5a3b]' : 'text-[#efe2cd]'
                      }`}
                    >
                      {rank}
                    </span>
                  )}

                  {/* File coordinate on bottom row */}
                  {rIdx === 7 && (
                    <span
                      aria-hidden="true"
                      className={`absolute bottom-0.5 right-1 text-[10px] sm:text-[11px] font-mono font-semibold leading-none pointer-events-none ${
                        isLight ? 'text-[#7f5a3b]' : 'text-[#efe2cd]'
                      }`}
                    >
                      {file}
                    </span>
                  )}

                  {/* Legal move affordance */}
                  {isTarget && !piece && (
                    <span
                      aria-hidden="true"
                      className="w-[28%] h-[28%] rounded-full bg-[#1a1612]/30 pointer-events-none"
                    />
                  )}
                  {isTarget && piece && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-[6%] rounded-full border-[4px] border-[#1a1612]/35 pointer-events-none"
                    />
                  )}

                  {piece && (
                    <span
                      draggable={isMovablePiece}
                      onDragStart={(e) => {
                        if (!isMovablePiece) {
                          e.preventDefault();
                          return;
                        }
                        setDragFrom(sq);
                        setSelected(sq);
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData('text/plain', sq);
                      }}
                      onDragEnd={() => setDragFrom(null)}
                      className={`relative z-10 w-[86%] h-[86%] flex items-center justify-center transition-transform duration-150 ${
                        isSelected ? 'scale-105' : ''
                      }`}
                    >
                      <ChessPieceSvg piece={piece} />
                    </span>
                  )}
                </button>
              );
            }),
          )}
        </div>

        {/* Inline Pawn Promotion Picker */}
        {pendingPromo && (
          <div
            role="dialog"
            aria-label="Choose promotion piece"
            className="absolute inset-0 z-30 bg-[#141210]/75 flex items-center justify-center p-4"
          >
            <div className="bg-[#231e19] border border-[#4a4035] rounded-lg p-4 shadow-2xl">
              <p className="text-sm font-medium text-[#f2e8d9] text-center mb-3">
                Promote pawn to
              </p>
              <div className="grid grid-cols-4 gap-2">
                {(['q', 'r', 'b', 'n'] as const).map((pt) => {
                  const char = (pendingPromo.color === 'w' ? pt.toUpperCase() : pt) as PieceChar;
                  return (
                    <button
                      key={pt}
                      type="button"
                      aria-label={`Promote to ${PIECE_NAMES[pt]}`}
                      onClick={() => handlePromotionPick(pt)}
                      className="w-14 h-14 p-1.5 rounded-md bg-[#eadcc6] hover:bg-[#d89b3c] transition-colors flex items-center justify-center cursor-pointer"
                    >
                      <ChessPieceSvg piece={char} />
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => setPendingPromo(null)}
                className="mt-3 w-full py-1.5 text-xs text-[#b7aa99] hover:text-[#f2e8d9] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

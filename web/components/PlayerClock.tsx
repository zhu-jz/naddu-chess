import { LOW_TIME_THRESHOLD_MS, formatClockMs } from '../chess/rules';
import type { Color, PieceChar, PieceType } from '../chess/types';
import { ChessPieceSvg } from './ChessPieces';

interface PlayerClockProps {
  name: string;
  subtitle?: string;
  color: Color;
  timeMs: number;
  isActive: boolean;
  isThinking?: boolean;
  capturedPieces: PieceType[];
  materialAdvantage: number;
  clockStarted: boolean;
}

export function PlayerClock({
  name,
  subtitle,
  color,
  timeMs,
  isActive,
  isThinking = false,
  capturedPieces,
  materialAdvantage,
  clockStarted,
}: PlayerClockProps) {
  const isLowTime = clockStarted && timeMs > 0 && timeMs < LOW_TIME_THRESHOLD_MS;
  const isFlagged = timeMs <= 0;

  // Captured pieces shown are enemy pieces captured by this player
  const enemyColor: Color = color === 'w' ? 'b' : 'w';

  return (
    <div
      className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg border transition-colors duration-150 ${
        isActive
          ? 'bg-[#26211c] border-[#d89b3c]/70'
          : 'bg-[#1b1815] border-[#2e2924]'
      }`}
      data-testid={`player-clock-${color}`}
    >
      <div className="min-w-0 flex items-center gap-3">
        <div
          className={`w-8 h-8 rounded-md flex items-center justify-center shrink-0 border ${
            color === 'w'
              ? 'bg-[#efe6d8] border-[#c4b59c]'
              : 'bg-[#6e5a46] border-[#8b735b]'
          }`}
          aria-hidden="true"
        >
          <ChessPieceSvg piece={color === 'w' ? 'K' : 'k'} className="w-6 h-6" />
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-[#f3eadb] truncate">{name}</span>
            {subtitle && (
              <span className="text-xs text-[#9c8f7f] truncate hidden sm:inline">
                · {subtitle}
              </span>
            )}
            {isThinking && (
              <span className="text-xs text-[#d89b3c] font-medium whitespace-nowrap">
                · Thinking
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 min-h-[18px] mt-0.5">
            {capturedPieces.length > 0 ? (
              <div className="flex items-center -space-x-1">
                {capturedPieces.slice(0, 12).map((pt, idx) => {
                  const char = (enemyColor === 'w' ? pt.toUpperCase() : pt) as PieceChar;
                  return (
                    <span key={`${pt}-${idx}`} className="w-4 h-4 inline-flex">
                      <ChessPieceSvg piece={char} />
                    </span>
                  );
                })}
              </div>
            ) : (
              <span className="text-[11px] text-[#7c7063]">
                {color === 'w' ? 'White' : 'Black'}
              </span>
            )}
            {materialAdvantage > 0 && (
              <span className="text-[11px] font-mono tabular-nums text-[#c4b49f] ml-1.5">
                +{materialAdvantage}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {isFlagged && (
          <span className="text-xs font-semibold text-[#f06565] whitespace-nowrap">
            Time out
          </span>
        )}
        {!isFlagged && isLowTime && (
          <span className="text-xs font-medium text-[#f06565] whitespace-nowrap hidden sm:inline">
            Low time
          </span>
        )}
        <div
          className={`px-3 py-1.5 rounded-md font-mono tabular-nums text-xl sm:text-2xl font-semibold tracking-tight leading-none min-w-[96px] sm:min-w-[108px] text-right transition-colors duration-150 ${
            isFlagged
              ? 'bg-[#4a1818] text-[#ffb4b4]'
              : isLowTime && isActive
                ? 'bg-[#6b1d1d] text-[#fff0f0]'
                : isActive
                  ? 'bg-[#d89b3c] text-[#17130f]'
                  : 'bg-[#141210] text-[#b4a796]'
          }`}
          aria-live={isActive ? 'off' : 'polite'}
          aria-label={`${name} clock ${formatClockMs(timeMs)}`}
        >
          {formatClockMs(timeMs)}
        </div>
      </div>
    </div>
  );
}

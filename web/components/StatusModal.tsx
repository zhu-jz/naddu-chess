import { useState } from 'react';
import { Check, Copy, Play, RefreshCw, Settings2, Trophy } from 'lucide-react';
import { formatClockMs } from '../chess/rules';
import type { GameOutcome } from '../chess/types';

interface PauseModalProps {
  timeControlLabel: string;
  whiteTimeMs: number;
  blackTimeMs: number;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export function PauseModal({
  timeControlLabel,
  whiteTimeMs,
  blackTimeMs,
  onResume,
  onRestart,
  onTitle,
}: PauseModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
      className="fixed inset-0 z-40 bg-[#0d0b0a]/80 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-sm bg-[#1f1b17] border border-[#3d342b] rounded-xl p-6 shadow-2xl">
        <p className="text-xs font-mono text-[#a69887]">{timeControlLabel}</p>
        <h2 id="pause-title" className="font-display text-2xl font-semibold text-[#faf3e7] mt-1">
          Match Paused
        </h2>
        <p className="text-sm text-[#b5a795] mt-1">
          Both clocks are frozen until you resume.
        </p>

        <div className="grid grid-cols-2 gap-3 my-5">
          <div className="bg-[#151310] border border-[#2c2620] rounded-lg p-3">
            <div className="text-xs text-[#9c8f7f]">White Clock</div>
            <div className="font-mono tabular-nums text-lg font-semibold text-[#faf3e7] mt-1">
              {formatClockMs(whiteTimeMs)}
            </div>
          </div>
          <div className="bg-[#151310] border border-[#2c2620] rounded-lg p-3">
            <div className="text-xs text-[#9c8f7f]">Black Clock</div>
            <div className="font-mono tabular-nums text-lg font-semibold text-[#faf3e7] mt-1">
              {formatClockMs(blackTimeMs)}
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <button
            type="button"
            onClick={onResume}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#d89b3c] hover:bg-[#e5aa4e] text-[#17130f] font-semibold text-sm transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Resume Match</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onRestart}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#38312a] bg-[#26211c] hover:bg-[#312b25] text-xs font-medium text-[#e8dece] transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Restart</span>
            </button>
            <button
              type="button"
              onClick={onTitle}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#38312a] bg-[#26211c] hover:bg-[#312b25] text-xs font-medium text-[#e8dece] transition-colors cursor-pointer"
            >
              <Settings2 className="w-3.5 h-3.5" />
              <span>Time Settings</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface GameOverModalProps {
  outcome: GameOutcome;
  onRematch: () => void;
  onSwapRematch: () => void;
  onTitle: () => void;
  onReviewBoard: () => void;
  onCopyPgn: () => void;
}

export function GameOverModal({
  outcome,
  onRematch,
  onSwapRematch,
  onTitle,
  onReviewBoard,
  onCopyPgn,
}: GameOverModalProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    onCopyPgn();
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="gameover-title"
      className="fixed inset-0 z-40 bg-[#0d0b0a]/80 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md bg-[#1f1b17] border border-[#443a30] rounded-xl p-6 shadow-2xl">
        <div className="flex items-center justify-between text-xs font-mono text-[#a69887]">
          <span>
            {outcome.timeControlLabel} · {outcome.strengthLabel}
          </span>
          <span className="font-semibold text-[#d89b3c]">{outcome.result}</span>
        </div>

        <div className="flex items-center gap-2.5 mt-2">
          <Trophy className="w-5 h-5 text-[#d89b3c] shrink-0" />
          <h2 id="gameover-title" className="font-display text-2xl font-semibold text-[#faf3e7]">
            {outcome.headline}
          </h2>
        </div>
        <p className="text-sm text-[#b5a795] mt-1">{outcome.reason}</p>

        <div className="grid grid-cols-3 gap-2.5 my-5">
          <div className="bg-[#151310] border border-[#2c2620] rounded-lg p-3">
            <div className="text-[11px] text-[#9c8f7f]">Moves</div>
            <div className="font-mono tabular-nums text-lg font-semibold text-[#faf3e7] mt-0.5">
              {outcome.movesPlayed}
            </div>
          </div>
          <div className="bg-[#151310] border border-[#2c2620] rounded-lg p-3">
            <div className="text-[11px] text-[#9c8f7f]">White Left</div>
            <div className="font-mono tabular-nums text-lg font-semibold text-[#faf3e7] mt-0.5">
              {formatClockMs(outcome.whiteTimeMs)}
            </div>
          </div>
          <div className="bg-[#151310] border border-[#2c2620] rounded-lg p-3">
            <div className="text-[11px] text-[#9c8f7f]">Black Left</div>
            <div className="font-mono tabular-nums text-lg font-semibold text-[#faf3e7] mt-0.5">
              {formatClockMs(outcome.blackTimeMs)}
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <button
            type="button"
            data-start="true"
            onClick={onRematch}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#d89b3c] hover:bg-[#e5aa4e] text-[#17130f] font-semibold text-sm transition-colors cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Play Again</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onSwapRematch}
              className="px-3 py-2 rounded-lg border border-[#38312a] bg-[#26211c] hover:bg-[#312b25] text-xs font-medium text-[#e8dece] transition-colors cursor-pointer"
            >
              Swap Colors
            </button>
            <button
              type="button"
              onClick={onTitle}
              className="px-3 py-2 rounded-lg border border-[#38312a] bg-[#26211c] hover:bg-[#312b25] text-xs font-medium text-[#e8dece] transition-colors cursor-pointer"
            >
              Change Time Control
            </button>
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={onReviewBoard}
              className="text-xs text-[#a69887] hover:text-[#faf3e7] cursor-pointer"
            >
              Inspect final board
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 text-xs text-[#c5b8a6] hover:text-[#faf3e7] cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#58c472]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'PGN Copied' : 'Copy PGN'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

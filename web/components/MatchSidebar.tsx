import { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Check,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Copy,
  Flag,
  Pause,
  RotateCcw,
  Settings2,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { EngineInfo, MoveRecord, StrengthOption, TimeControl } from '../chess/types';

interface MatchSidebarProps {
  timeControl: TimeControl;
  strength: StrengthOption;
  moves: MoveRecord[];
  viewPly: number;
  onSelectPly: (ply: number) => void;
  engineInfo: EngineInfo | null;
  soundEnabled: boolean;
  onToggleSound: () => void;
  showEvalBar: boolean;
  onToggleEvalBar: () => void;
  onFlipBoard: () => void;
  onPause: () => void;
  onTakeback: () => void;
  canTakeback: boolean;
  onResign: () => void;
  onOfferDraw: () => void;
  canEndGame: boolean;
  onCopyPgn: () => void;
  onNewSetup: () => void;
  statusBanner?: string | null;
}

function formatScore(info: EngineInfo | null): string {
  if (!info) return '—';
  if (info.scoreType === 'mate') {
    return `${info.scoreValue > 0 ? '+' : '-'}M${Math.abs(info.scoreValue)}`;
  }
  const val = info.scoreValue / 100;
  return `${val > 0 ? '+' : ''}${val.toFixed(2)}`;
}

export function MatchSidebar({
  timeControl,
  strength,
  moves,
  viewPly,
  onSelectPly,
  engineInfo,
  soundEnabled,
  onToggleSound,
  showEvalBar,
  onToggleEvalBar,
  onFlipBoard,
  onPause,
  onTakeback,
  canTakeback,
  onResign,
  onOfferDraw,
  canEndGame,
  onCopyPgn,
  onNewSetup,
  statusBanner,
}: MatchSidebarProps) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (listRef.current && viewPly === moves.length) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [moves.length, viewPly]);

  const rows: { moveNumber: number; white?: MoveRecord; black?: MoveRecord }[] = [];
  for (let i = 0; i < moves.length; i += 2) {
    rows.push({
      moveNumber: Math.floor(i / 2) + 1,
      white: moves[i],
      black: moves[i + 1],
    });
  }

  const handleCopy = () => {
    onCopyPgn();
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <aside className="w-full lg:w-[360px] xl:w-[390px] shrink-0 bg-[#1b1815] border border-[#2f2a25] rounded-xl flex flex-col lg:max-h-[760px] overflow-hidden">
      {/* Dock Header */}
      <div className="px-4 py-3 border-b border-[#2b2621] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-sm font-semibold text-[#faf3e7] truncate">
            {timeControl.category} {timeControl.label}
          </div>
          <div className="text-xs text-[#9c8f7f] truncate">
            Naddu · {strength.label}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            tabIndex={-1}
            aria-label={soundEnabled ? 'Mute sound' : 'Unmute sound'}
            title="Toggle sound (M)"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleSound();
            }}
            className="w-9 h-9 rounded-md flex items-center justify-center text-[#b5a795] hover:text-[#faf3e7] hover:bg-[#2a241f] transition-colors cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label={showEvalBar ? 'Hide evaluation bar' : 'Show evaluation bar'}
            title="Toggle evaluation bar"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleEvalBar();
            }}
            className={`w-9 h-9 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
              showEvalBar
                ? 'text-[#d89b3c] hover:bg-[#2a241f]'
                : 'text-[#8c7f70] hover:text-[#faf3e7] hover:bg-[#2a241f]'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Flip board"
            title="Flip board (F)"
            onClick={(e) => {
              e.currentTarget.blur();
              onFlipBoard();
            }}
            className="w-9 h-9 rounded-md flex items-center justify-center text-[#b5a795] hover:text-[#faf3e7] hover:bg-[#2a241f] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Pause match"
            title="Pause (P)"
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            className="w-9 h-9 rounded-md flex items-center justify-center text-[#b5a795] hover:text-[#faf3e7] hover:bg-[#2a241f] transition-colors cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Live UCI Engine Readout (real data only) */}
      <div className="px-4 py-2 border-b border-[#26211d] bg-[#161411] flex items-center justify-between text-xs font-mono tabular-nums text-[#a69887]">
        <span>
          Eval <strong className="text-[#f3eadb]">{formatScore(engineInfo)}</strong>
        </span>
        <span>
          Depth {engineInfo ? engineInfo.depth : '—'}
          {engineInfo && engineInfo.nps > 0
            ? ` · ${Math.round(engineInfo.nps / 1000)}k n/s`
            : ''}
        </span>
      </div>

      {statusBanner && (
        <div className="px-4 py-2 bg-[#2b2217] border-b border-[#4a3922] text-xs text-[#f2d08b]">
          {statusBanner}
        </div>
      )}

      {/* SAN Move List */}
      <div
        ref={listRef}
        className="flex-1 min-h-[180px] max-h-[300px] lg:max-h-none overflow-y-auto px-3 py-2"
        aria-label="Move history"
      >
        {rows.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-[#7d7163] py-8">
            Make a move to start the clocks.
          </div>
        ) : (
          <div className="space-y-0.5 font-mono tabular-nums text-sm">
            {rows.map((row) => (
              <div
                key={row.moveNumber}
                className="grid grid-cols-[36px_1fr_1fr] items-center gap-1 rounded px-1 py-0.5 hover:bg-[#231f1b]"
              >
                <span className="text-xs text-[#7c7063] select-none">{row.moveNumber}.</span>

                {row.white && (
                  <button
                    type="button"
                    onClick={() => onSelectPly(row.white!.ply)}
                    className={`text-left px-2 py-1 rounded transition-colors cursor-pointer ${
                      viewPly === row.white.ply
                        ? 'bg-[#d89b3c] text-[#17130f] font-semibold'
                        : 'text-[#efe6d8] hover:bg-[#2d2722]'
                    }`}
                  >
                    {row.white.san}
                  </button>
                )}

                {row.black ? (
                  <button
                    type="button"
                    onClick={() => onSelectPly(row.black!.ply)}
                    className={`text-left px-2 py-1 rounded transition-colors cursor-pointer ${
                      viewPly === row.black.ply
                        ? 'bg-[#d89b3c] text-[#17130f] font-semibold'
                        : 'text-[#efe6d8] hover:bg-[#2d2722]'
                    }`}
                  >
                    {row.black.san}
                  </button>
                ) : (
                  <span />
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* History Step Navigation */}
      <div className="px-3 py-2 border-t border-[#2b2621] flex items-center justify-between gap-1 bg-[#161411]">
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="First position"
            disabled={viewPly === 0}
            onClick={() => onSelectPly(0)}
            className="w-8 h-8 rounded flex items-center justify-center text-[#b5a795] hover:bg-[#2a241f] hover:text-[#faf3e7] disabled:opacity-30 cursor-pointer disabled:cursor-default"
          >
            <ChevronFirst className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Previous move"
            disabled={viewPly === 0}
            onClick={() => onSelectPly(Math.max(0, viewPly - 1))}
            className="w-8 h-8 rounded flex items-center justify-center text-[#b5a795] hover:bg-[#2a241f] hover:text-[#faf3e7] disabled:opacity-30 cursor-pointer disabled:cursor-default"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Next move"
            disabled={viewPly >= moves.length}
            onClick={() => onSelectPly(Math.min(moves.length, viewPly + 1))}
            className="w-8 h-8 rounded flex items-center justify-center text-[#b5a795] hover:bg-[#2a241f] hover:text-[#faf3e7] disabled:opacity-30 cursor-pointer disabled:cursor-default"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Latest move"
            disabled={viewPly >= moves.length}
            onClick={() => onSelectPly(moves.length)}
            className="w-8 h-8 rounded flex items-center justify-center text-[#b5a795] hover:bg-[#2a241f] hover:text-[#faf3e7] disabled:opacity-30 cursor-pointer disabled:cursor-default"
          >
            <ChevronLast className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          disabled={moves.length === 0}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium text-[#c5b8a6] hover:text-[#faf3e7] hover:bg-[#2a241f] disabled:opacity-35 transition-colors cursor-pointer disabled:cursor-default whitespace-nowrap"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-[#58c472]" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copied PGN' : 'Copy PGN'}</span>
        </button>
      </div>

      {/* Match Action Controls */}
      <div className="p-3 border-t border-[#2b2621] grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={!canTakeback}
          onClick={onTakeback}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md border border-[#352f28] bg-[#221e1a] hover:bg-[#2c2722] text-xs font-medium text-[#e8dece] disabled:opacity-35 transition-colors cursor-pointer disabled:cursor-default whitespace-nowrap"
        >
          <Undo2 className="w-3.5 h-3.5" />
          <span>Takeback</span>
        </button>

        <button
          type="button"
          disabled={!canEndGame}
          onClick={onOfferDraw}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md border border-[#352f28] bg-[#221e1a] hover:bg-[#2c2722] text-xs font-medium text-[#e8dece] disabled:opacity-35 transition-colors cursor-pointer disabled:cursor-default whitespace-nowrap"
        >
          <span>Offer Draw</span>
        </button>

        <button
          type="button"
          disabled={!canEndGame}
          onClick={onResign}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md border border-[#522727] bg-[#2c1919] hover:bg-[#3d2121] text-xs font-medium text-[#f2b2b2] disabled:opacity-35 transition-colors cursor-pointer disabled:cursor-default whitespace-nowrap"
        >
          <Flag className="w-3.5 h-3.5" />
          <span>Resign</span>
        </button>

        <button
          type="button"
          onClick={onNewSetup}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md border border-[#352f28] bg-[#221e1a] hover:bg-[#2c2722] text-xs font-medium text-[#e8dece] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Settings2 className="w-3.5 h-3.5" />
          <span>Time Settings</span>
        </button>
      </div>
    </aside>
  );
}

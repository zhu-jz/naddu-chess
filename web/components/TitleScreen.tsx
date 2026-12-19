import { Clock, Cpu, Play, SlidersHorizontal, Swords } from 'lucide-react';
import {
  START_FEN,
  STRENGTH_OPTIONS,
  TIME_PRESETS,
  buildCustomTimeControl,
  parseFen,
} from '../chess/rules';
import type {
  ClockMode,
  SideChoice,
  StoredPreferences,
  StrengthId,
  TimeCategory,
  TimeControl,
} from '../chess/types';
import { ChessPieceSvg, NadduCrestSvg } from './ChessPieces';

interface TitleScreenProps {
  prefs: StoredPreferences;
  selectedTimeControl: TimeControl;
  onUpdatePrefs: (patch: Partial<StoredPreferences>) => void;
  onStartMatch: () => void;
}

const PREVIEW_BOARD = parseFen(START_FEN).board;
const CATEGORIES: TimeCategory[] = ['Bullet', 'Blitz', 'Rapid', 'Classical'];

export function TitleScreen({
  prefs,
  selectedTimeControl,
  onUpdatePrefs,
  onStartMatch,
}: TitleScreenProps) {
  const isCustom = prefs.timeControlId === 'custom';
  const activeRecord = prefs.records[selectedTimeControl.category];
  const totalPlayed = activeRecord.wins + activeRecord.draws + activeRecord.losses;

  const customPreview = buildCustomTimeControl(
    prefs.customMode,
    prefs.customMinutes,
    prefs.customIncrementSec,
    prefs.customMovetimeSec,
  );

  return (
    <div className="min-h-dvh bg-[#141210] text-[#f3eadb] flex flex-col justify-between">
      <main className="flex-1 w-full max-w-[1200px] mx-auto px-5 sm:px-8 py-8 lg:py-10 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Stage: Interactive Board Centerpiece & Emblem */}
          <div className="lg:col-span-5 flex flex-col items-center lg:items-start">
            <div className="flex items-center gap-3.5 mb-5">
              <NadduCrestSvg className="w-12 h-12 shrink-0" />
              <div>
                <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#faf3e7] leading-none">
                  Naddu Chess
                </h1>
                <p className="text-sm text-[#a69887] mt-1">
                  Timed UCI chess against the embedded NNUE engine
                </p>
              </div>
            </div>

            {/* Tactile Mini Board Showcase */}
            <div className="w-full max-w-[360px] lg:max-w-[400px] rounded-xl border border-[#3a322a] bg-[#1d1916] p-3.5 shadow-[0_24px_60px_rgba(0,0,0,0.5)]">
              <div className="flex items-center justify-between text-xs font-mono tabular-nums text-[#b5a795] mb-2.5 px-0.5">
                <span>Naddu Engine</span>
                <span>{selectedTimeControl.label}</span>
              </div>

              <div className="grid grid-cols-8 grid-rows-8 aspect-square rounded-md overflow-hidden border border-[#443a30]">
                {[8, 7, 6, 5, 4, 3, 2, 1].map((rank) =>
                  ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((file) => {
                    const sq = `${file}${rank}`;
                    const fileNum = file.charCodeAt(0) - 97;
                    const isLight = (fileNum + rank) % 2 === 1;
                    const piece = PREVIEW_BOARD[sq];
                    const highlight = sq === 'e2' || sq === 'e4';
                    return (
                      <div
                        key={sq}
                        className={`flex items-center justify-center ${
                          highlight
                            ? isLight
                              ? 'bg-[#e6cf8b]'
                              : 'bg-[#b7954a]'
                            : isLight
                              ? 'bg-[#eadcc6]'
                              : 'bg-[#9b714d]'
                        }`}
                      >
                        {piece && (
                          <div className="w-[84%] h-[84%]">
                            <ChessPieceSvg piece={piece} />
                          </div>
                        )}
                      </div>
                    );
                  }),
                )}
              </div>

              <div className="flex items-center justify-between text-xs text-[#a69887] mt-2.5 px-0.5">
                <span>
                  {prefs.sideChoice === 'watch'
                    ? 'Engine vs Engine'
                    : prefs.sideChoice === 'w'
                      ? 'You play White'
                      : prefs.sideChoice === 'b'
                        ? 'You play Black'
                        : 'Random side'}
                </span>
                <span className="font-mono tabular-nums">
                  {totalPlayed > 0
                    ? `${activeRecord.wins}W · ${activeRecord.draws}D · ${activeRecord.losses}L`
                    : `${selectedTimeControl.category} match`}
                </span>
              </div>
            </div>
          </div>

          {/* Right Stage: Match & Time Control Configuration */}
          <div className="lg:col-span-7 bg-[#1c1916] border border-[#322c26] rounded-xl p-5 sm:p-7">
            <div className="flex items-baseline justify-between gap-4 pb-4 border-b border-[#2d2722]">
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#faf3e7]">
                Match Time Control
              </h2>
              <span className="text-xs font-mono tabular-nums text-[#a69887]">
                {selectedTimeControl.category} · {selectedTimeControl.label}
              </span>
            </div>

            {/* Preset Time Controls Grid */}
            <div className="mt-5 space-y-4">
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {TIME_PRESETS.map((preset) => {
                  const active = prefs.timeControlId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onUpdatePrefs({ timeControlId: preset.id })}
                      aria-pressed={active}
                      className={`px-3 py-2.5 rounded-lg border text-left transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d89b3c] ${
                        active
                          ? 'bg-[#2e261b] border-[#d89b3c] text-[#faf3e7]'
                          : 'bg-[#151310] border-[#2c2722] text-[#d6cab9] hover:border-[#4b4137] hover:bg-[#1f1b18]'
                      }`}
                    >
                      <div className="font-mono tabular-nums text-base font-semibold leading-tight">
                        {preset.label}
                      </div>
                      <div className="text-[11px] text-[#9b8d7d] mt-0.5">{preset.category}</div>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => onUpdatePrefs({ timeControlId: 'custom' })}
                  aria-pressed={isCustom}
                  className={`px-3 py-2.5 rounded-lg border text-left transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d89b3c] ${
                    isCustom
                      ? 'bg-[#2e261b] border-[#d89b3c] text-[#faf3e7]'
                      : 'bg-[#151310] border-[#2c2722] text-[#d6cab9] hover:border-[#4b4137] hover:bg-[#1f1b18]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-mono tabular-nums text-base font-semibold leading-tight">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-[#d89b3c]" />
                    <span>Custom</span>
                  </div>
                  <div className="text-[11px] text-[#9b8d7d] mt-0.5 truncate">
                    {customPreview.label}
                  </div>
                </button>
              </div>

              {/* Custom Time Settings Drawer */}
              {isCustom && (
                <div className="p-4 rounded-lg bg-[#151310] border border-[#352e27] space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#b5a795] flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#d89b3c]" />
                      Clock Mode
                    </span>
                    <div className="inline-flex rounded-md bg-[#1e1a17] p-0.5 border border-[#332c25]">
                      {(
                        [
                          { id: 'fischer', label: 'Fischer Clock' },
                          { id: 'movetime', label: 'Per-Move Limit' },
                        ] as { id: ClockMode; label: string }[]
                      ).map((modeOpt) => (
                        <button
                          key={modeOpt.id}
                          type="button"
                          onClick={() => onUpdatePrefs({ customMode: modeOpt.id })}
                          className={`px-3 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                            prefs.customMode === modeOpt.id
                              ? 'bg-[#d89b3c] text-[#16130f]'
                              : 'text-[#b5a795] hover:text-[#f3eadb]'
                          }`}
                        >
                          {modeOpt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {prefs.customMode === 'fischer' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <label className="block">
                        <div className="flex items-center justify-between text-xs text-[#b5a795] mb-1.5">
                          <span>Minutes per side</span>
                          <span className="font-mono tabular-nums text-[#faf3e7] font-semibold">
                            {prefs.customMinutes} min
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.5}
                          max={60}
                          step={0.5}
                          value={prefs.customMinutes}
                          onChange={(e) =>
                            onUpdatePrefs({ customMinutes: Number(e.target.value) })
                          }
                          className="w-full accent-[#d89b3c] cursor-pointer"
                        />
                      </label>

                      <label className="block">
                        <div className="flex items-center justify-between text-xs text-[#b5a795] mb-1.5">
                          <span>Increment per move</span>
                          <span className="font-mono tabular-nums text-[#faf3e7] font-semibold">
                            +{prefs.customIncrementSec} sec
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={30}
                          step={1}
                          value={prefs.customIncrementSec}
                          onChange={(e) =>
                            onUpdatePrefs({ customIncrementSec: Number(e.target.value) })
                          }
                          className="w-full accent-[#d89b3c] cursor-pointer"
                        />
                      </label>
                    </div>
                  ) : (
                    <label className="block">
                      <div className="flex items-center justify-between text-xs text-[#b5a795] mb-1.5">
                        <span>Seconds per move</span>
                        <span className="font-mono tabular-nums text-[#faf3e7] font-semibold">
                          {prefs.customMovetimeSec} sec
                        </span>
                      </div>
                      <input
                        type="range"
                        min={2}
                        max={60}
                        step={1}
                        value={prefs.customMovetimeSec}
                        onChange={(e) =>
                          onUpdatePrefs({ customMovetimeSec: Number(e.target.value) })
                        }
                        className="w-full accent-[#d89b3c] cursor-pointer"
                      />
                    </label>
                  )}
                </div>
              )}

              {/* Side & Engine Strength */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#2d2722]">
                <div>
                  <span className="text-xs font-medium text-[#a69887] flex items-center gap-1.5 mb-2">
                    <Swords className="w-3.5 h-3.5 text-[#d89b3c]" />
                    Play As
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { id: 'w', label: 'White' },
                        { id: 'b', label: 'Black' },
                        { id: 'random', label: 'Random' },
                        { id: 'watch', label: 'AI vs AI' },
                      ] as { id: SideChoice; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdatePrefs({ sideChoice: opt.id })}
                        aria-pressed={prefs.sideChoice === opt.id}
                        className={`px-3 py-2 rounded-md text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                          prefs.sideChoice === opt.id
                            ? 'bg-[#2e261b] border-[#d89b3c] text-[#faf3e7]'
                            : 'bg-[#151310] border-[#2c2722] text-[#bfb3a3] hover:border-[#4a4035]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="text-xs font-medium text-[#a69887] flex items-center gap-1.5 mb-2">
                    <Cpu className="w-3.5 h-3.5 text-[#d89b3c]" />
                    Naddu Strength
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {STRENGTH_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdatePrefs({ strengthId: opt.id as StrengthId })}
                        aria-pressed={prefs.strengthId === opt.id}
                        title={opt.summary}
                        className={`px-3 py-2 rounded-md text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                          prefs.strengthId === opt.id
                            ? 'bg-[#2e261b] border-[#d89b3c] text-[#faf3e7]'
                            : 'bg-[#151310] border-[#2c2722] text-[#bfb3a3] hover:border-[#4a4035]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Start Action */}
              <div className="pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-[#9b8d7d]">
                  {STRENGTH_OPTIONS.find((s) => s.id === prefs.strengthId)?.summary}
                </p>
                <button
                  type="button"
                  data-start="true"
                  onClick={onStartMatch}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#d89b3c] hover:bg-[#e5aa4e] text-[#17130f] font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#faf3e7]"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Start Match</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Quiet bottom utility strip */}
      <footer className="w-full max-w-[1200px] mx-auto px-5 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#7e7264]">
        <span>Enter / Space Start · P Pause · F Flip Board · M Mute</span>
        <div className="flex items-center gap-4">
          {CATEGORIES.filter((cat) => {
            const r = prefs.records[cat];
            return r.wins + r.draws + r.losses > 0;
          }).map((cat) => {
            const r = prefs.records[cat];
            return (
              <span key={cat} className="font-mono tabular-nums">
                {cat} {r.wins}-{r.draws}-{r.losses}
              </span>
            );
          })}
          <a
            href="/examples/analysis.html"
            className="text-[#a69887] hover:text-[#faf3e7] underline-offset-4 hover:underline transition-colors"
          >
            Board Analysis
          </a>
          <a
            href="/examples/console.html"
            className="text-[#a69887] hover:text-[#faf3e7] underline-offset-4 hover:underline transition-colors"
          >
            UCI Console
          </a>
        </div>
      </footer>
    </div>
  );
}

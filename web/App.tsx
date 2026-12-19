import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  LOW_TIME_THRESHOLD_MS,
  START_FEN,
  STRENGTH_OPTIONS,
  TIME_PRESETS,
  applyClockMoveCompletion,
  applyUciMove,
  buildCustomTimeControl,
  buildPgn,
  getCapturedAndMaterial,
  hasSufficientMatingMaterial,
  isInsufficientMaterialDraw,
  oppositeColor,
  parseFen,
  repetitionKey,
  toFen,
} from './chess/rules';
import { soundFx } from './chess/sound';
import { loadPreferences, savePreferences } from './chess/storage';
import type {
  Color,
  EngineInfo,
  GameOutcome,
  GamePhase,
  MoveRecord,
  PositionState,
  StoredPreferences,
  TimeControl,
} from './chess/types';
import { NadduClient } from './chess/uciClient';
import { ChessBoard } from './components/ChessBoard';
import { MatchSidebar } from './components/MatchSidebar';
import { PlayerClock } from './components/PlayerClock';
import { GameOverModal, PauseModal } from './components/StatusModal';
import { TitleScreen } from './components/TitleScreen';

function resolveTimeControl(prefs: StoredPreferences): TimeControl {
  if (prefs.timeControlId === 'custom') {
    return buildCustomTimeControl(
      prefs.customMode,
      prefs.customMinutes,
      prefs.customIncrementSec,
      prefs.customMovetimeSec,
    );
  }
  return TIME_PRESETS.find((t) => t.id === prefs.timeControlId) || TIME_PRESETS[6];
}

export function App() {
  const [prefs, setPrefs] = useState<StoredPreferences>(() => loadPreferences());
  const [phase, setPhase] = useState<GamePhase>('title');
  const [humanColor, setHumanColor] = useState<Color | null>('w'); // null = Engine vs Engine
  const [orientation, setOrientation] = useState<Color>('w');

  const [position, setPosition] = useState<PositionState>(() => parseFen(START_FEN));
  const [moves, setMoves] = useState<MoveRecord[]>([]);
  const [viewPly, setViewPly] = useState<number>(0);
  const [legalMoves, setLegalMoves] = useState<string[]>([]);
  const [engineInfo, setEngineInfo] = useState<EngineInfo | null>(null);
  const [engineThinking, setEngineThinking] = useState<boolean>(false);

  const [whiteTimeMs, setWhiteTimeMs] = useState<number>(300_000);
  const [blackTimeMs, setBlackTimeMs] = useState<number>(300_000);
  const [clockStarted, setClockStarted] = useState<boolean>(false);
  const [outcome, setOutcome] = useState<GameOutcome | null>(null);
  const [showOutcomeModal, setShowOutcomeModal] = useState<boolean>(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const clientRef = useRef<NadduClient | null>(null);
  const matchIdRef = useRef<number>(0);
  const clocksRef = useRef<{ w: number; b: number }>({ w: 300_000, b: 300_000 });
  const turnStartedAtRef = useRef<number | null>(null);
  const activeTurnRef = useRef<Color>('w');
  const positionRef = useRef<PositionState>(parseFen(START_FEN));
  const movesRef = useRef<MoveRecord[]>([]);
  const repCountsRef = useRef<Map<string, number>>(new Map());
  const lowTimeSecondRef = useRef<number>(-1);
  const phaseRef = useRef<GamePhase>('title');
  const timeControlRef = useRef<TimeControl>(resolveTimeControl(prefs));
  const strengthRef = useRef(
    STRENGTH_OPTIONS.find((s) => s.id === prefs.strengthId) || STRENGTH_OPTIONS[0],
  );
  const humanColorRef = useRef<Color | null>('w');

  const selectedTimeControl = useMemo(() => resolveTimeControl(prefs), [prefs]);
  const selectedStrength = useMemo(
    () => STRENGTH_OPTIONS.find((s) => s.id === prefs.strengthId) || STRENGTH_OPTIONS[0],
    [prefs.strengthId],
  );

  // Sync refs and preferences
  useEffect(() => {
    phaseRef.current = phase;
    document.body.dataset.state = phase;
  }, [phase]);

  useEffect(() => {
    soundFx.enabled = prefs.soundEnabled;
    savePreferences(prefs);
  }, [prefs]);

  useEffect(() => {
    timeControlRef.current = selectedTimeControl;
  }, [selectedTimeControl]);

  useEffect(() => {
    strengthRef.current = selectedStrength;
  }, [selectedStrength]);

  useEffect(() => {
    humanColorRef.current = humanColor;
  }, [humanColor]);

  // Initialize Naddu client once
  useEffect(() => {
    clientRef.current = new NadduClient();
    return () => {
      clientRef.current?.dispose();
      clientRef.current = null;
    };
  }, []);

  const updatePrefs = useCallback((patch: Partial<StoredPreferences>) => {
    setPrefs((prev) => ({ ...prev, ...patch }));
  }, []);

  const finishMatch = useCallback(
    (winner: Color | 'draw', reason: string) => {
      if (phaseRef.current === 'gameover') return;
      clientRef.current?.abortAndReset();
      turnStartedAtRef.current = null;
      setEngineThinking(false);

      const hc = humanColorRef.current;
      const tc = timeControlRef.current;
      const st = strengthRef.current;
      const result = winner === 'w' ? '1-0' : winner === 'b' ? '0-1' : '1/2-1/2';

      let headline = 'Draw';
      let isVictory = false;
      if (winner !== 'draw') {
        if (hc === null) {
          headline = winner === 'w' ? 'White Wins' : 'Black Wins';
          isVictory = true;
        } else if (winner === hc) {
          headline = 'You Win';
          isVictory = true;
        } else {
          headline = 'Naddu Wins';
        }
      }

      soundFx.gameOver(isVictory);

      const snapshot: GameOutcome = {
        result,
        winner,
        reason,
        headline,
        movesPlayed: Math.ceil(movesRef.current.length / 2),
        whiteTimeMs: clocksRef.current.w,
        blackTimeMs: clocksRef.current.b,
        timeControlLabel: `${tc.category} ${tc.label}`,
        strengthLabel: st.label,
      };

      setOutcome(snapshot);
      setShowOutcomeModal(true);
      setPhase('gameover');

      // Record W/D/L when playing against Naddu
      if (hc !== null) {
        setPrefs((prev) => {
          const cat = tc.category;
          const prevRec = prev.records[cat];
          const nextRec = {
            wins: prevRec.wins + (winner === hc ? 1 : 0),
            draws: prevRec.draws + (winner === 'draw' ? 1 : 0),
            losses: prevRec.losses + (winner !== 'draw' && winner !== hc ? 1 : 0),
          };
          return {
            ...prev,
            records: {
              ...prev.records,
              [cat]: nextRec,
            },
          };
        });
      }
    },
    [],
  );

  // Trigger engine move when it is Naddu's turn
  const requestEngineMove = useCallback(
    async (currentMatchId: number, currentTurn: Color, uciMoves: string[]) => {
      const client = clientRef.current;
      if (!client || phaseRef.current !== 'playing' || matchIdRef.current !== currentMatchId) return;

      const tc = timeControlRef.current;
      const st = strengthRef.current;
      const wRemaining = Math.max(50, Math.round(clocksRef.current.w));
      const bRemaining = Math.max(50, Math.round(clocksRef.current.b));

      let goCommand: string;
      if (st.uciLimit !== 'clock') {
        goCommand = `go ${st.uciLimit}`;
      } else if (tc.mode === 'movetime') {
        const budget = Math.max(100, Math.min((tc.movetimeMs ?? tc.initialMs) - 80, (currentTurn === 'w' ? wRemaining : bRemaining) - 80));
        goCommand = `go movetime ${Math.round(budget)}`;
      } else {
        goCommand = `go wtime ${wRemaining} btime ${bRemaining} winc ${tc.incrementMs} binc ${tc.incrementMs}`;
      }

      setEngineThinking(true);
      const startedAt = performance.now();

      try {
        const res = await client.search({
          moves: uciMoves,
          sideToMove: currentTurn,
          goCommand,
          onInfo: (info) => {
            if (matchIdRef.current === currentMatchId) {
              setEngineInfo(info);
            }
          },
        });

        if (matchIdRef.current !== currentMatchId || phaseRef.current !== 'playing') return;

        // Add subtle pacing only on ultra-fast capped strengths so pieces don't teleport instantaneously
        const elapsed = performance.now() - startedAt;
        if (st.uciLimit !== 'clock' && elapsed < 180) {
          await new Promise((r) => window.setTimeout(r, 180 - elapsed));
        }
        if (matchIdRef.current !== currentMatchId || phaseRef.current !== 'playing') return;

        setEngineThinking(false);
        if (res.bestmove && res.bestmove !== '(none)') {
          await commitMoveRef.current(res.bestmove, currentMatchId);
        }
      } catch (err) {
        if ((err as Error)?.message !== 'ABORTED' && matchIdRef.current === currentMatchId) {
          setEngineThinking(false);
          setStatusBanner('Engine search was interrupted. Click Resume or Restart.');
        }
      }
    },
    [],
  );

  const commitMove = useCallback(
    async (uci: string, expectedMatchId?: number) => {
      const mid = expectedMatchId ?? matchIdRef.current;
      if (mid !== matchIdRef.current || phaseRef.current !== 'playing') return;

      const prevPos = positionRef.current;
      const mover = prevPos.turn;
      const tc = timeControlRef.current;

      // Update mover's clock
      const now = performance.now();
      const elapsed = turnStartedAtRef.current !== null ? now - turnStartedAtRef.current : 0;
      const clockResult = applyClockMoveCompletion(clocksRef.current[mover], elapsed, tc);

      clocksRef.current[mover] = clockResult.nextMs;
      if (mover === 'w') setWhiteTimeMs(clockResult.nextMs);
      else setBlackTimeMs(clockResult.nextMs);

      if (clockResult.flagged) {
        const opp = oppositeColor(mover);
        const oppCanMate = hasSufficientMatingMaterial(prevPos.board, opp);
        finishMatch(
          oppCanMate ? opp : 'draw',
          oppCanMate
            ? `${mover === 'w' ? 'White' : 'Black'} ran out of time.`
            : `${mover === 'w' ? 'White' : 'Black'} flagged, but ${opp === 'w' ? 'White' : 'Black'} has insufficient mating material.`,
        );
        return;
      }

      // Apply move locally for immediate crisp board rendering
      const applied = applyUciMove(prevPos, uci, legalMoves, false);
      const nextPos = applied.nextState;
      const nextPly = movesRef.current.length + 1;
      const record: MoveRecord = {
        ply: nextPly,
        uci,
        san: applied.san,
        color: mover,
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        piece: applied.piece,
        captured: applied.captured,
        promotion: applied.promotion,
        isCastle: applied.isCastle,
        isCheck: applied.isCheck,
        fenAfter: toFen(nextPos),
        boardAfter: nextPos.board,
        clockAfterMs: clockResult.nextMs,
      };

      const nextMoves = [...movesRef.current, record];
      movesRef.current = nextMoves;
      positionRef.current = nextPos;
      activeTurnRef.current = nextPos.turn;

      // Repetition tracking
      const rKey = repetitionKey(nextPos);
      const nextRepCount = (repCountsRef.current.get(rKey) || 0) + 1;
      repCountsRef.current.set(rKey, nextRepCount);

      setPosition(nextPos);
      setMoves(nextMoves);
      setViewPly(nextPly);
      setClockStarted(true);
      setStatusBanner(null);
      turnStartedAtRef.current = performance.now();
      lowTimeSecondRef.current = -1;

      // Sound feedback
      if (applied.isCheck) soundFx.check();
      else if (applied.isCastle) soundFx.castle();
      else if (applied.captured) soundFx.capture();
      else soundFx.move();

      // Ask Naddu for authoritative legal moves / checkmate / stalemate
      const client = clientRef.current;
      if (!client) return;
      const uciList = nextMoves.map((m) => m.uci);
      let status;
      try {
        status = await client.getLegalMoves(uciList);
      } catch {
        return;
      }
      if (mid !== matchIdRef.current || phaseRef.current !== 'playing') return;

      setLegalMoves(status.legalMoves);

      if (status.terminal === 'checkmate') {
        // Patch last move SAN from + to #
        const patched = [...movesRef.current];
        const last = patched[patched.length - 1];
        if (last) {
          patched[patched.length - 1] = {
            ...last,
            isCheckmate: true,
            san: last.san.endsWith('+') ? `${last.san.slice(0, -1)}#` : `${last.san}#`,
          };
          movesRef.current = patched;
          setMoves(patched);
        }
        finishMatch(mover, `${mover === 'w' ? 'White' : 'Black'} delivered checkmate.`);
        return;
      }

      if (status.terminal === 'stalemate') {
        finishMatch('draw', 'Draw by stalemate.');
        return;
      }

      if (nextRepCount >= 3) {
        finishMatch('draw', 'Draw by threefold repetition.');
        return;
      }

      if (nextPos.halfmoveClock >= 100) {
        finishMatch('draw', 'Draw by the fifty-move rule.');
        return;
      }

      if (isInsufficientMaterialDraw(nextPos.board)) {
        finishMatch('draw', 'Draw by insufficient mating material.');
        return;
      }

      // Dispatch Naddu if it's the engine's turn
      const hc = humanColorRef.current;
      if (hc === null || nextPos.turn !== hc) {
        void requestEngineMove(mid, nextPos.turn, uciList);
      }
    },
    [finishMatch, legalMoves, requestEngineMove],
  );

  const commitMoveRef = useRef(commitMove);
  useEffect(() => {
    commitMoveRef.current = commitMove;
  }, [commitMove]);

  const startNewMatch = useCallback(
    async (overrideHumanColor?: Color | null) => {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }

      const tc = resolveTimeControl(prefs);
      timeControlRef.current = tc;
      strengthRef.current =
        STRENGTH_OPTIONS.find((s) => s.id === prefs.strengthId) || STRENGTH_OPTIONS[0];

      let chosenColor: Color | null;
      if (overrideHumanColor !== undefined) {
        chosenColor = overrideHumanColor;
      } else if (prefs.sideChoice === 'watch') {
        chosenColor = null;
      } else if (prefs.sideChoice === 'random') {
        chosenColor = Math.random() < 0.5 ? 'w' : 'b';
      } else {
        chosenColor = prefs.sideChoice;
      }

      const mid = matchIdRef.current + 1;
      matchIdRef.current = mid;

      const startPos = parseFen(START_FEN);
      positionRef.current = startPos;
      movesRef.current = [];
      activeTurnRef.current = 'w';
      humanColorRef.current = chosenColor;
      clocksRef.current = { w: tc.initialMs, b: tc.initialMs };
      repCountsRef.current = new Map([[repetitionKey(startPos), 1]]);
      lowTimeSecondRef.current = -1;

      const engineMovesFirst = chosenColor === 'b' || chosenColor === null;
      turnStartedAtRef.current = engineMovesFirst ? performance.now() : null;

      setHumanColor(chosenColor);
      setOrientation(chosenColor === 'b' ? 'b' : 'w');
      setPosition(startPos);
      setMoves([]);
      setViewPly(0);
      setLegalMoves([]);
      setEngineInfo(null);
      setEngineThinking(false);
      setWhiteTimeMs(tc.initialMs);
      setBlackTimeMs(tc.initialMs);
      setClockStarted(engineMovesFirst);
      setOutcome(null);
      setShowOutcomeModal(false);
      setStatusBanner(null);
      setPhase('playing');
      phaseRef.current = 'playing';

      const client = clientRef.current;
      if (!client) return;

      await client.newGame();
      if (mid !== matchIdRef.current) return;

      const initialStatus = await client.getLegalMoves([]);
      if (mid !== matchIdRef.current) return;
      setLegalMoves(initialStatus.legalMoves);

      if (engineMovesFirst) {
        void requestEngineMove(mid, 'w', []);
      }
    },
    [prefs, requestEngineMove],
  );

  // Support ?autostart=1 on first load
  const autostartDoneRef = useRef(false);
  useEffect(() => {
    if (autostartDoneRef.current) return;
    autostartDoneRef.current = true;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      void startNewMatch();
    }
  }, [startNewMatch]);

  // High-precision 100ms live clock tick loop
  useEffect(() => {
    if (phase !== 'playing' || !clockStarted) return;

    const interval = window.setInterval(() => {
      if (phaseRef.current !== 'playing' || turnStartedAtRef.current === null) return;
      const side = activeTurnRef.current;
      const elapsed = performance.now() - turnStartedAtRef.current;
      const liveRemaining = Math.max(0, clocksRef.current[side] - elapsed);

      if (side === 'w') setWhiteTimeMs(liveRemaining);
      else setBlackTimeMs(liveRemaining);

      // Gentle low-time tick once per second below 10s for the human player
      if (
        humanColorRef.current === side &&
        liveRemaining > 0 &&
        liveRemaining < 10_000 &&
        liveRemaining < LOW_TIME_THRESHOLD_MS
      ) {
        const sec = Math.floor(liveRemaining / 1000);
        if (sec !== lowTimeSecondRef.current) {
          lowTimeSecondRef.current = sec;
          soundFx.lowTime();
        }
      }

      if (liveRemaining <= 0) {
        clocksRef.current[side] = 0;
        const opp = oppositeColor(side);
        const oppCanMate = hasSufficientMatingMaterial(positionRef.current.board, opp);
        finishMatch(
          oppCanMate ? opp : 'draw',
          oppCanMate
            ? `${side === 'w' ? 'White' : 'Black'} ran out of time.`
            : `${side === 'w' ? 'White' : 'Black'} flagged, but ${opp === 'w' ? 'White' : 'Black'} has insufficient mating material.`,
        );
      }
    }, 100);

    return () => window.clearInterval(interval);
  }, [phase, clockStarted, finishMatch]);

  const handlePause = useCallback(() => {
    if (phaseRef.current !== 'playing') return;
    // Commit elapsed time before freezing clocks
    if (turnStartedAtRef.current !== null) {
      const side = activeTurnRef.current;
      const elapsed = performance.now() - turnStartedAtRef.current;
      const nextMs = Math.max(0, clocksRef.current[side] - elapsed);
      clocksRef.current[side] = nextMs;
      if (side === 'w') setWhiteTimeMs(nextMs);
      else setBlackTimeMs(nextMs);
      turnStartedAtRef.current = null;
    }
    clientRef.current?.abortAndReset();
    setEngineThinking(false);
    setPhase('paused');
  }, []);

  const handleResume = useCallback(async () => {
    if (phaseRef.current !== 'paused') return;
    const mid = matchIdRef.current;
    setPhase('playing');
    phaseRef.current = 'playing';

    if (clockStarted) {
      turnStartedAtRef.current = performance.now();
    }

    const client = clientRef.current;
    if (!client) return;
    const uciList = movesRef.current.map((m) => m.uci);
    const status = await client.getLegalMoves(uciList);
    if (mid !== matchIdRef.current || phaseRef.current !== 'playing') return;
    setLegalMoves(status.legalMoves);

    const hc = humanColorRef.current;
    if (hc === null || positionRef.current.turn !== hc) {
      void requestEngineMove(mid, positionRef.current.turn, uciList);
    }
  }, [clockStarted, requestEngineMove]);

  const handleReturnToTitle = useCallback(() => {
    matchIdRef.current += 1;
    clientRef.current?.abortAndReset();
    turnStartedAtRef.current = null;
    setEngineThinking(false);
    setShowOutcomeModal(false);
    setPhase('title');
  }, []);

  const handleTakeback = useCallback(async () => {
    if (phaseRef.current !== 'playing' || humanColorRef.current === null) return;
    const hc = humanColorRef.current;
    if (movesRef.current.length === 0) return;

    clientRef.current?.abortAndReset();
    setEngineThinking(false);

    // Roll back to human's previous turn
    const pliesToPop = positionRef.current.turn === hc ? 2 : 1;
    const targetLen = Math.max(0, movesRef.current.length - pliesToPop);
    if (targetLen === 0 && hc === 'b') {
      // Cannot pop past White's opening move without re-running engine; restart clean instead
      void startNewMatch('b');
      return;
    }

    const keptMoves = movesRef.current.slice(0, targetLen);
    let rebuiltPos = parseFen(START_FEN);
    const rebuiltReps = new Map<string, number>([[repetitionKey(rebuiltPos), 1]]);
    for (const rec of keptMoves) {
      rebuiltPos = applyUciMove(rebuiltPos, rec.uci).nextState;
      const k = repetitionKey(rebuiltPos);
      rebuiltReps.set(k, (rebuiltReps.get(k) || 0) + 1);
    }

    movesRef.current = keptMoves;
    positionRef.current = rebuiltPos;
    activeTurnRef.current = rebuiltPos.turn;
    repCountsRef.current = rebuiltReps;
    turnStartedAtRef.current = keptMoves.length > 0 ? performance.now() : null;

    setMoves(keptMoves);
    setPosition(rebuiltPos);
    setViewPly(keptMoves.length);
    setClockStarted(keptMoves.length > 0);
    setStatusBanner('Last move taken back.');

    const client = clientRef.current;
    if (!client) return;
    const status = await client.getLegalMoves(keptMoves.map((m) => m.uci));
    setLegalMoves(status.legalMoves);
  }, [startNewMatch]);

  const handleOfferDraw = useCallback(() => {
    if (phaseRef.current !== 'playing' || humanColorRef.current === null) return;
    if (movesRef.current.length < 10) {
      setStatusBanner('Naddu declined — too early in the opening.');
      return;
    }
    const hc = humanColorRef.current;
    const engineColor = oppositeColor(hc);
    const engineScore = engineInfo
      ? engineInfo.scoreType === 'mate'
        ? engineInfo.scoreValue * (engineColor === 'w' ? 1 : -1) * 10000
        : engineInfo.scoreValue * (engineColor === 'w' ? 1 : -1)
      : 0;

    if (engineScore <= 25) {
      finishMatch('draw', 'Draw agreed with Naddu.');
    } else {
      setStatusBanner('Naddu declined the draw offer.');
    }
  }, [engineInfo, finishMatch]);

  const handleResign = useCallback(() => {
    if (phaseRef.current !== 'playing') return;
    const hc = humanColorRef.current;
    if (hc === null) {
      finishMatch('draw', 'Match stopped.');
    } else {
      finishMatch(oppositeColor(hc), 'You resigned the match.');
    }
  }, [finishMatch]);

  const handleCopyPgn = useCallback(() => {
    const hc = humanColorRef.current;
    const whiteName = hc === 'w' ? 'You' : 'Naddu';
    const blackName = hc === 'b' ? 'You' : 'Naddu';
    const pgn = buildPgn({
      whiteName,
      blackName,
      timeControl: timeControlRef.current,
      moves: movesRef.current,
      result: outcome?.result,
    });
    navigator.clipboard?.writeText(pgn).catch(() => {});
  }, [outcome]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (phase === 'title') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          void startNewMatch();
        }
        return;
      }

      if (e.key === 'Escape' || e.key.toLowerCase() === 'p') {
        if (phase === 'playing') {
          e.preventDefault();
          handlePause();
        } else if (phase === 'paused') {
          e.preventDefault();
          void handleResume();
        }
      } else if (e.key.toLowerCase() === 'f') {
        setOrientation((prev) => (prev === 'w' ? 'b' : 'w'));
      } else if (e.key.toLowerCase() === 'm') {
        updatePrefs({ soundEnabled: !prefs.soundEnabled });
      } else if (e.key === 'ArrowLeft') {
        setViewPly((p) => Math.max(0, p - 1));
      } else if (e.key === 'ArrowRight') {
        setViewPly((p) => Math.min(moves.length, p + 1));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, prefs.soundEnabled, moves.length, startNewMatch, handlePause, handleResume, updatePrefs]);

  // Displayed board supports stepping through move history cleanly
  const displayedBoard = useMemo(() => {
    if (viewPly === 0) return parseFen(START_FEN).board;
    if (viewPly === moves.length) return position.board;
    return moves[viewPly - 1]?.boardAfter ?? position.board;
  }, [viewPly, moves, position.board]);

  const displayedLastMove = useMemo(() => {
    if (viewPly === 0) return null;
    const rec = moves[viewPly - 1];
    return rec ? { from: rec.from, to: rec.to } : null;
  }, [viewPly, moves]);

  const material = useMemo(() => getCapturedAndMaterial(displayedBoard), [displayedBoard]);

  const isViewingLive = viewPly === moves.length;
  const canHumanInteract =
    phase === 'playing' &&
    isViewingLive &&
    !engineThinking &&
    humanColor !== null &&
    position.turn === humanColor;

  if (phase === 'title') {
    return (
      <TitleScreen
        prefs={prefs}
        selectedTimeControl={selectedTimeControl}
        onUpdatePrefs={updatePrefs}
        onStartMatch={() => void startNewMatch()}
      />
    );
  }

  const topColor: Color = orientation === 'w' ? 'b' : 'w';
  const bottomColor: Color = orientation;

  const labelFor = (c: Color) => {
    if (humanColor === null) return c === 'w' ? 'Naddu (White)' : 'Naddu (Black)';
    return humanColor === c ? 'You' : 'Naddu';
  };

  const subtitleFor = (c: Color) => {
    if (humanColor === null || humanColor !== c) return selectedStrength.label;
    return undefined;
  };

  return (
    <div className="min-h-dvh bg-[#141210] text-[#f3eadb] flex items-center justify-center p-3 sm:p-5 lg:p-6">
      <main className="w-full max-w-[1160px] flex flex-col lg:flex-row items-center lg:items-stretch justify-center gap-5 lg:gap-7">
        {/* Board + Top/Bottom Tournament Clocks */}
        <section className="w-full lg:flex-1 flex flex-col gap-2.5 max-w-[min(92vw,680px)] lg:max-w-[min(66vh+36px,680px)]">
          <PlayerClock
            name={labelFor(topColor)}
            subtitle={subtitleFor(topColor)}
            color={topColor}
            timeMs={topColor === 'w' ? whiteTimeMs : blackTimeMs}
            isActive={phase === 'playing' && position.turn === topColor}
            isThinking={engineThinking && position.turn === topColor}
            capturedPieces={topColor === 'w' ? material.capturedByWhite : material.capturedByBlack}
            materialAdvantage={
              topColor === 'w'
                ? Math.max(0, material.whiteAdvantage)
                : Math.max(0, -material.whiteAdvantage)
            }
            clockStarted={clockStarted}
          />

          <ChessBoard
            board={displayedBoard}
            turn={position.turn}
            orientation={orientation}
            legalMoves={legalMoves}
            canInteract={canHumanInteract}
            lastMove={displayedLastMove}
            onMove={(uci) => void commitMove(uci)}
            showEvalBar={prefs.showEvalBar}
            engineInfo={engineInfo}
          />

          <PlayerClock
            name={labelFor(bottomColor)}
            subtitle={subtitleFor(bottomColor)}
            color={bottomColor}
            timeMs={bottomColor === 'w' ? whiteTimeMs : blackTimeMs}
            isActive={phase === 'playing' && position.turn === bottomColor}
            isThinking={engineThinking && position.turn === bottomColor}
            capturedPieces={
              bottomColor === 'w' ? material.capturedByWhite : material.capturedByBlack
            }
            materialAdvantage={
              bottomColor === 'w'
                ? Math.max(0, material.whiteAdvantage)
                : Math.max(0, -material.whiteAdvantage)
            }
            clockStarted={clockStarted}
          />
        </section>

        {/* Right Perimeter Dock */}
        <MatchSidebar
          timeControl={selectedTimeControl}
          strength={selectedStrength}
          moves={moves}
          viewPly={viewPly}
          onSelectPly={setViewPly}
          engineInfo={engineInfo}
          soundEnabled={prefs.soundEnabled}
          onToggleSound={() => updatePrefs({ soundEnabled: !prefs.soundEnabled })}
          showEvalBar={prefs.showEvalBar}
          onToggleEvalBar={() => updatePrefs({ showEvalBar: !prefs.showEvalBar })}
          onFlipBoard={() => setOrientation((prev) => (prev === 'w' ? 'b' : 'w'))}
          onPause={handlePause}
          onTakeback={() => void handleTakeback()}
          canTakeback={phase === 'playing' && humanColor !== null && moves.length > 0}
          onResign={handleResign}
          onOfferDraw={handleOfferDraw}
          canEndGame={phase === 'playing'}
          onCopyPgn={handleCopyPgn}
          onNewSetup={handleReturnToTitle}
          statusBanner={
            phase === 'gameover' && !showOutcomeModal && outcome
              ? `${outcome.headline} (${outcome.result}) — ${outcome.reason}`
              : !isViewingLive
                ? `Viewing move ${viewPly} of ${moves.length} — press → to return to live board.`
                : statusBanner
          }
        />
      </main>

      {phase === 'paused' && (
        <PauseModal
          timeControlLabel={`${selectedTimeControl.category} ${selectedTimeControl.label}`}
          whiteTimeMs={whiteTimeMs}
          blackTimeMs={blackTimeMs}
          onResume={() => void handleResume()}
          onRestart={() => void startNewMatch(humanColor)}
          onTitle={handleReturnToTitle}
        />
      )}

      {phase === 'gameover' && showOutcomeModal && outcome && (
        <GameOverModal
          outcome={outcome}
          onRematch={() => void startNewMatch(humanColor)}
          onSwapRematch={() =>
            void startNewMatch(humanColor ? oppositeColor(humanColor) : null)
          }
          onTitle={handleReturnToTitle}
          onReviewBoard={() => setShowOutcomeModal(false)}
          onCopyPgn={handleCopyPgn}
        />
      )}

      {/* Floating reopen button when inspecting final board */}
      {phase === 'gameover' && !showOutcomeModal && outcome && (
        <div className="fixed bottom-4 right-4 z-30 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowOutcomeModal(true)}
            className="px-4 py-2 rounded-lg bg-[#26211c] border border-[#4a3f34] text-xs font-medium text-[#f3eadb] hover:bg-[#312b25] shadow-lg cursor-pointer"
          >
            Match Summary
          </button>
          <button
            type="button"
            data-start="true"
            onClick={() => void startNewMatch(humanColor)}
            className="px-4 py-2 rounded-lg bg-[#d89b3c] hover:bg-[#e5aa4e] text-[#17130f] text-xs font-semibold shadow-lg cursor-pointer"
          >
            Play Again
          </button>
        </div>
      )}
    </div>
  );
}
export default App;

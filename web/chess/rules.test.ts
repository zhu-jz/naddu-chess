import test from 'node:test';
import assert from 'node:assert/strict';
import {
  START_FEN,
  TIME_PRESETS,
  applyClockMoveCompletion,
  applyUciMove,
  buildCustomTimeControl,
  buildPgn,
  formatClockMs,
  getCapturedAndMaterial,
  hasSufficientMatingMaterial,
  isInsufficientMaterialDraw,
  isKingInCheck,
  isPromotionMove,
  parseFen,
  repetitionKey,
  toFen,
} from './rules';

test('parseFen and toFen round-trip the starting position', () => {
  const pos = parseFen(START_FEN);
  assert.equal(toFen(pos), START_FEN);
  assert.equal(pos.turn, 'w');
  assert.equal(pos.board.e1, 'K');
  assert.equal(pos.board.e8, 'k');
});

test('applyUciMove formats standard opening moves and en passant into SAN', () => {
  let pos = parseFen(START_FEN);
  const m1 = applyUciMove(pos, 'e2e4', ['e2e4', 'e2e3']);
  assert.equal(m1.san, 'e4');
  assert.equal(m1.nextState.epSquare, 'e3');
  pos = m1.nextState;

  const m2 = applyUciMove(pos, 'd7d5', ['d7d5', 'e7e5']);
  assert.equal(m2.san, 'd5');
  pos = m2.nextState;

  const m3 = applyUciMove(pos, 'e4e5', ['e4e5', 'e4d5']);
  pos = m3.nextState;

  const m4 = applyUciMove(pos, 'f7f5', ['f7f5']);
  assert.equal(m4.nextState.epSquare, 'f6');
  pos = m4.nextState;

  // En passant capture exf6
  const m5 = applyUciMove(pos, 'e5f6', ['e5f6']);
  assert.equal(m5.san, 'exf6');
  assert.equal(m5.captured, 'p');
  assert.equal(m5.nextState.board.f5, undefined);
  assert.equal(m5.nextState.board.f6, 'P');
});

test('applyUciMove handles castling and disambiguated knight moves', () => {
  const castlePos = parseFen('r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1');
  const ks = applyUciMove(castlePos, 'e1g1', ['e1g1', 'e1c1']);
  assert.equal(ks.san, 'O-O');
  assert.equal(ks.nextState.board.g1, 'K');
  assert.equal(ks.nextState.board.f1, 'R');
  assert.equal(ks.nextState.board.h1, undefined);
  assert.equal(ks.nextState.castling.K, false);
  assert.equal(ks.nextState.castling.Q, false);

  const disambigPos = parseFen('4k3/8/8/8/8/8/3N4/1N2K3 w - - 0 1');
  const knightMove = applyUciMove(disambigPos, 'b1c3', ['b1c3', 'd2c4', 'b1d2']);
  assert.equal(knightMove.san, 'Nc3');

  const twoKnightsPos = parseFen('4k3/8/8/8/8/8/1N3N2/4K3 w - - 0 1');
  const ambiguous = applyUciMove(twoKnightsPos, 'b2d3', ['b2d3', 'f2d3']);
  assert.equal(ambiguous.san, 'Nbd3');
});

test('promotion detection and check/checkmate suffix formatting', () => {
  const promoPos = parseFen('4k3/P7/8/8/8/8/8/4K3 w - - 0 1');
  assert.equal(isPromotionMove(promoPos.board, 'a7', 'a8', ['a7a8q', 'a7a8r', 'a7a8b', 'a7a8n']), true);
  const res = applyUciMove(promoPos, 'a7a8q', ['a7a8q'], false);
  assert.equal(res.san, 'a8=Q+');
  assert.equal(res.isCheck, true);
  assert.equal(isKingInCheck(res.nextState.board, 'b'), true);
});

test('material difference and insufficient material rules', () => {
  const kvk = parseFen('4k3/8/8/8/8/8/8/4K3 w - - 0 1');
  assert.equal(isInsufficientMaterialDraw(kvk.board), true);
  assert.equal(hasSufficientMatingMaterial(kvk.board, 'w'), false);

  const kbvk = parseFen('4k3/8/8/8/8/8/8/4KB2 w - - 0 1');
  assert.equal(isInsufficientMaterialDraw(kbvk.board), true);
  assert.equal(hasSufficientMatingMaterial(kbvk.board, 'w'), false);

  const krvk = parseFen('4k3/8/8/8/8/8/8/4KR2 w - - 0 1');
  assert.equal(isInsufficientMaterialDraw(krvk.board), false);
  assert.equal(hasSufficientMatingMaterial(krvk.board, 'w'), true);

  const mat = getCapturedAndMaterial(krvk.board);
  assert.equal(mat.whiteAdvantage, 5);
});

test('clock formatting switches to tenths below 20 seconds', () => {
  assert.equal(formatClockMs(300_000), '05:00');
  assert.equal(formatClockMs(61_000), '01:01');
  assert.equal(formatClockMs(19_940), '0:19.9');
  assert.equal(formatClockMs(4_210), '0:04.2');
  assert.equal(formatClockMs(0), '0:00.0');
  assert.equal(formatClockMs(3_661_000), '1:01:01');
});

test('Fischer increment and movetime clock completion math', () => {
  const blitz32 = TIME_PRESETS.find((t) => t.id === '3+2')!;
  const after = applyClockMoveCompletion(180_000, 4_500, blitz32);
  assert.equal(after.flagged, false);
  assert.equal(after.nextMs, 177_500);

  const flagged = applyClockMoveCompletion(2_000, 2_500, blitz32);
  assert.equal(flagged.flagged, true);
  assert.equal(flagged.nextMs, 0);

  const moveTc = buildCustomTimeControl('movetime', 5, 0, 15);
  const resetAfter = applyClockMoveCompletion(15_000, 7_200, moveTc);
  assert.equal(resetAfter.flagged, false);
  assert.equal(resetAfter.nextMs, 15_000);
});

test('repetitionKey ignores move counters and PGN formats cleanly', () => {
  const p1 = parseFen('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1');
  const p2 = parseFen('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 6 12');
  assert.equal(repetitionKey(p1), repetitionKey(p2));

  const pgn = buildPgn({
    whiteName: 'You',
    blackName: 'Naddu',
    timeControl: TIME_PRESETS[6],
    moves: [],
    result: '1-0',
  });
  assert.ok(pgn.includes('[TimeControl "300+3"]'));
  assert.ok(pgn.includes('[Result "1-0"]'));
});

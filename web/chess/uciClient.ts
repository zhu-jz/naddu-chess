import type { Color, EngineInfo } from './types';

export interface LegalStatusResult {
  legalMoves: string[];
  terminal: 'checkmate' | 'stalemate' | null;
}

export interface SearchRequest {
  moves: string[];
  sideToMove: Color;
  goCommand: string;
  onInfo?: (info: EngineInfo) => void;
}

export interface SearchResult {
  bestmove: string;
  ponder?: string;
}

export function parseUciInfoLine(line: string, sideToMove: Color): EngineInfo | null {
  if (!line.startsWith('info ')) return null;
  const depthMatch = /\bdepth (\d+)/.exec(line);
  const scoreMatch = /\bscore (cp|mate) (-?\d+)/.exec(line);
  if (!depthMatch || !scoreMatch) return null;

  const seldepthMatch = /\bseldepth (\d+)/.exec(line);
  const nodesMatch = /\bnodes (\d+)/.exec(line);
  const npsMatch = /\bnps (\d+)/.exec(line);
  const timeMatch = /\btime (\d+)/.exec(line);
  const pvMatch = /\bpv (.+)$/.exec(line);

  const rawScore = Number(scoreMatch[2]);
  const sign = sideToMove === 'w' ? 1 : -1;

  return {
    depth: Number(depthMatch[1]),
    seldepth: seldepthMatch ? Number(seldepthMatch[1]) : undefined,
    scoreType: scoreMatch[1] as 'cp' | 'mate',
    scoreValue: rawScore * sign,
    nodes: nodesMatch ? Number(nodesMatch[1]) : 0,
    nps: npsMatch ? Number(npsMatch[1]) : 0,
    timeMs: timeMatch ? Number(timeMatch[1]) : 0,
    pv: pvMatch ? pvMatch[1].trim().split(/\s+/) : [],
  };
}

export class NadduClient {
  private worker: Worker | null = null;
  private generation = 0;
  private pendingLegal: ((res: LegalStatusResult) => void) | null = null;
  private pendingSearch: {
    resolve: (res: SearchResult) => void;
    reject: (err: Error) => void;
    sideToMove: Color;
    onInfo?: (info: EngineInfo) => void;
  } | null = null;
  private readyPromise: Promise<void> | null = null;
  private resolveReady: (() => void) | null = null;

  private ensureWorker(): Worker {
    if (this.worker) return this.worker;
    const worker = new Worker('/naddu.js');
    this.worker = worker;
    this.readyPromise = new Promise<void>((resolve) => {
      this.resolveReady = resolve;
    });

    worker.onmessage = (event: MessageEvent<string>) => {
      const line = String(event.data || '').trim();
      if (!line) return;

      if (line === 'readyok' && this.resolveReady) {
        this.resolveReady();
        this.resolveReady = null;
        return;
      }

      if (this.pendingLegal) {
        if (line === 'checkmate' || line === 'stalemate') {
          const cb = this.pendingLegal;
          this.pendingLegal = null;
          cb({ legalMoves: [], terminal: line });
          return;
        }
        if (/^([a-h][1-8][a-h][1-8][qrbn]?)( [a-h][1-8][a-h][1-8][qrbn]?)*$/.test(line)) {
          const cb = this.pendingLegal;
          this.pendingLegal = null;
          cb({ legalMoves: line.split(' '), terminal: null });
          return;
        }
      }

      if (this.pendingSearch) {
        if (line.startsWith('info ')) {
          const parsed = parseUciInfoLine(line, this.pendingSearch.sideToMove);
          if (parsed && this.pendingSearch.onInfo) {
            this.pendingSearch.onInfo(parsed);
          }
          return;
        }
        if (line.startsWith('bestmove ')) {
          const tokens = line.split(/\s+/);
          const bestmove = tokens[1] || '';
          const ponderIdx = tokens.indexOf('ponder');
          const ponder = ponderIdx >= 0 ? tokens[ponderIdx + 1] : undefined;
          const pending = this.pendingSearch;
          this.pendingSearch = null;
          pending.resolve({ bestmove, ponder });
        }
      }
    };

    worker.onerror = (err) => {
      if (this.pendingSearch) {
        const pending = this.pendingSearch;
        this.pendingSearch = null;
        pending.reject(new Error(err.message || 'Naddu worker error'));
      }
    };

    worker.postMessage('uci');
    worker.postMessage('setoption name Hash value 16');
    worker.postMessage('isready');
    return worker;
  }

  public async newGame(): Promise<void> {
    this.abortAndReset();
    const worker = this.ensureWorker();
    if (this.readyPromise) await this.readyPromise;
    worker.postMessage('ucinewgame');
  }

  public abortAndReset(): void {
    this.generation += 1;
    if (this.pendingSearch) {
      this.pendingSearch.reject(new Error('ABORTED'));
      this.pendingSearch = null;
    }
    this.pendingLegal = null;
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
      this.readyPromise = null;
      this.resolveReady = null;
    }
  }

  public async getLegalMoves(moves: string[]): Promise<LegalStatusResult> {
    const gen = this.generation;
    const worker = this.ensureWorker();
    if (this.readyPromise) await this.readyPromise;
    if (gen !== this.generation) {
      throw new Error('ABORTED');
    }

    return new Promise<LegalStatusResult>((resolve) => {
      this.pendingLegal = resolve;
      const posCmd = moves.length ? `position startpos moves ${moves.join(' ')}` : 'position startpos';
      worker.postMessage(posCmd);
      worker.postMessage('moves');
    });
  }

  public async search(req: SearchRequest): Promise<SearchResult> {
    const gen = this.generation;
    const worker = this.ensureWorker();
    if (this.readyPromise) await this.readyPromise;
    if (gen !== this.generation) {
      throw new Error('ABORTED');
    }

    return new Promise<SearchResult>((resolve, reject) => {
      this.pendingSearch = {
        resolve,
        reject,
        sideToMove: req.sideToMove,
        onInfo: req.onInfo,
      };
      const posCmd = req.moves.length ? `position startpos moves ${req.moves.join(' ')}` : 'position startpos';
      worker.postMessage(posCmd);
      worker.postMessage(req.goCommand);
    });
  }

  public dispose(): void {
    this.abortAndReset();
  }
}

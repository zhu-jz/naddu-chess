class ChessSound {
  private ctx: AudioContext | null = null;
  public enabled = true;

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(freq: number, duration: number, type: OscillatorType, gainPeak: number, delay = 0): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.65), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  public move(): void {
    this.playTone(210, 0.065, 'triangle', 0.14);
  }

  public capture(): void {
    this.playTone(320, 0.05, 'sawtooth', 0.11);
    this.playTone(150, 0.09, 'triangle', 0.16, 0.015);
  }

  public castle(): void {
    this.playTone(215, 0.06, 'triangle', 0.13);
    this.playTone(245, 0.065, 'triangle', 0.13, 0.075);
  }

  public check(): void {
    this.playTone(540, 0.09, 'sine', 0.14);
    this.playTone(720, 0.12, 'sine', 0.12, 0.06);
  }

  public lowTime(): void {
    this.playTone(680, 0.045, 'sine', 0.07);
  }

  public gameOver(victory: boolean): void {
    if (victory) {
      this.playTone(440, 0.14, 'triangle', 0.12, 0);
      this.playTone(554.37, 0.14, 'triangle', 0.12, 0.1);
      this.playTone(659.25, 0.28, 'triangle', 0.14, 0.2);
    } else {
      this.playTone(392, 0.16, 'triangle', 0.11, 0);
      this.playTone(329.63, 0.26, 'triangle', 0.12, 0.12);
    }
  }
}

export const soundFx = new ChessSound();

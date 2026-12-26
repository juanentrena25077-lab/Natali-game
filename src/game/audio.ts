/**
 * Pure Web Audio API 8-bit chiptune sound synthesizer (zero external files).
 */
export class RetroAudio {
  private ctx: AudioContext | null = null;
  private muted = false;

  public unlock(): void {
    if (this.muted) return;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtor) {
        this.ctx = new AudioCtor();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(val: boolean): void {
    this.muted = val;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (!this.muted) {
      this.unlock();
      this.playTone(660, 0.05, 'square', 0.05);
    }
    return this.muted;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'square',
    gainLevel = 0.08,
    endFreq?: number,
    delay = 0,
  ): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    try {
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(gainLevel, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.01);
    } catch {
      // Ignore audio errors in restricted headless contexts
    }
  }

  private pitchJitter(): number {
    return 0.94 + Math.random() * 0.12;
  }

  public jump(): void {
    this.unlock();
    const p = this.pitchJitter();
    this.playTone(230 * p, 0.14, 'square', 0.075, 560 * p);
  }

  public star(): void {
    this.unlock();
    const p = this.pitchJitter();
    this.playTone(880 * p, 0.06, 'square', 0.065, undefined, 0);
    this.playTone(1318 * p, 0.12, 'square', 0.065, undefined, 0.055);
  }

  public heart(): void {
    this.unlock();
    this.playTone(523, 0.07, 'triangle', 0.1, undefined, 0);
    this.playTone(659, 0.07, 'triangle', 0.1, undefined, 0.06);
    this.playTone(784, 0.08, 'triangle', 0.1, undefined, 0.12);
    this.playTone(1046, 0.18, 'triangle', 0.11, undefined, 0.18);
  }

  public powerup(): void {
    this.unlock();
    const notes = [392, 523, 659, 784, 988];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.07, 'square', 0.055, undefined, idx * 0.05);
    });
  }

  public bump(): void {
    this.unlock();
    this.playTone(190, 0.07, 'triangle', 0.11, 110);
  }

  public blockBreak(): void {
    this.unlock();
    this.playTone(240, 0.06, 'sawtooth', 0.09, 95, 0);
    this.playTone(150, 0.09, 'square', 0.07, 65, 0.04);
  }

  public stomp(combo = 1): void {
    this.unlock();
    const boost = Math.min(combo - 1, 4) * 55;
    this.playTone(320 + boost, 0.06, 'square', 0.085, 110);
    this.playTone(480 + boost, 0.08, 'triangle', 0.07, 680 + boost, 0.045);
  }

  public telegraph(): void {
    this.unlock();
    this.playTone(420, 0.06, 'sawtooth', 0.03, 560);
  }

  public hurt(): void {
    this.unlock();
    this.playTone(280, 0.11, 'sawtooth', 0.09, 130, 0);
    this.playTone(180, 0.18, 'square', 0.08, 75, 0.09);
  }

  public gameover(): void {
    this.unlock();
    const seq = [392, 370, 330, 262];
    seq.forEach((freq, i) => {
      this.playTone(freq, i === seq.length - 1 ? 0.38 : 0.15, 'triangle', 0.1, undefined, i * 0.16);
    });
  }

  public victoryFanfare(): void {
    this.unlock();
    const notes: Array<[number, number, number]> = [
      [523, 0.11, 0],
      [659, 0.11, 0.11],
      [784, 0.11, 0.22],
      [1046, 0.24, 0.33],
      [784, 0.11, 0.6],
      [880, 0.12, 0.72],
      [1046, 0.55, 0.85],
    ];
    notes.forEach(([freq, dur, delay]) => {
      this.playTone(freq, dur, 'square', 0.065, undefined, delay);
      this.playTone(freq * 0.5, dur, 'triangle', 0.06, undefined, delay);
    });
  }
}

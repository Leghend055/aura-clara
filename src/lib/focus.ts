import type { FocusAmbient, FocusSession } from '../types';

const AMBIENTS: FocusAmbient[] = ['library', 'rain', 'forest', 'space'];

export function parseFocusSessions(value: unknown): FocusSession[] {
  if (!Array.isArray(value)) return [];
  return value.slice(-250).flatMap((item: unknown) => {
    if (!item || typeof item !== 'object') return [];
    const candidate = item as Partial<FocusSession>;
    if (typeof candidate.startedAt !== 'string' || typeof candidate.completedAt !== 'string') return [];
    if (!Number.isFinite(candidate.durationMinutes) || Number(candidate.durationMinutes) < 1 || Number(candidate.durationMinutes) > 180) return [];
    return [{
      id: typeof candidate.id === 'string' ? candidate.id.slice(0, 100) : `focus-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      startedAt: candidate.startedAt,
      completedAt: candidate.completedAt,
      durationMinutes: Math.round(Number(candidate.durationMinutes)),
      objective: typeof candidate.objective === 'string' ? candidate.objective.slice(0, 140) : '',
      ambient: AMBIENTS.includes(candidate.ambient as FocusAmbient) ? candidate.ambient as FocusAmbient : 'library',
    }];
  });
}

export function playFocusChime(): void {
  try {
    const context = new AudioContext();
    const master = context.createGain();
    master.gain.setValueAtTime(0.0001, context.currentTime);
    master.gain.exponentialRampToValueAtTime(0.075, context.currentTime + 0.04);
    master.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 1.1);
    master.connect(context.destination);
    [523.25, 659.25, 783.99].forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, context.currentTime + index * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.6, context.currentTime + index * 0.16 + 0.035);
      gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + index * 0.16 + 0.34);
      oscillator.connect(gain);
      gain.connect(master);
      oscillator.start(context.currentTime + index * 0.16);
      oscillator.stop(context.currentTime + index * 0.16 + 0.36);
    });
    window.setTimeout(() => { void context.close().catch(() => undefined); }, 1500);
  } catch { /* El temporizador funciona aunque el navegador no admita audio. */ }
}

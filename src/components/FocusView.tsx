import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen, CheckCircle2, Clock3, Coffee, Leaf, Moon, Pause, Play, RotateCcw,
  Target, Timer, Volume2, VolumeX, CloudRain, Trees, Sparkles, TrendingUp, Zap,
} from 'lucide-react';
import type { FocusAmbient, FocusSession } from '../types';
import { playFocusChime } from '../lib/focus';

type FocusPhase = 'focus' | 'shortBreak' | 'longBreak';
type FocusTimerState = {
  phase: FocusPhase;
  focusMinutes: number;
  remainingSeconds: number;
  running: boolean;
  endsAt: number | null;
  startedAt: number | null;
  objective: string;
  ambient: FocusAmbient;
  soundEnabled: boolean;
};

type Props = {
  workspaceId: string;
  workspaceTitle: string;
  sessions: FocusSession[];
  onSessionComplete: (session: FocusSession) => void;
};

const DURATION_OPTIONS = [15, 25, 45, 60];
const PHASE_DURATION: Record<Exclude<FocusPhase, 'focus'>, number> = { shortBreak: 5, longBreak: 15 };
const AMBIENTS: { id: FocusAmbient; name: string; subtitle: string; icon: typeof BookOpen }[] = [
  { id: 'library', name: 'Biblioteca', subtitle: 'Sereno y cálido', icon: BookOpen },
  { id: 'rain', name: 'Lluvia', subtitle: 'Ventana lluviosa', icon: CloudRain },
  { id: 'forest', name: 'Bosque', subtitle: 'Verde y natural', icon: Trees },
  { id: 'space', name: 'Espacio', subtitle: 'Noche estelar', icon: Sparkles },
];

function defaultTimer(): FocusTimerState {
  return { phase: 'focus', focusMinutes: 25, remainingSeconds: 25 * 60, running: false, endsAt: null, startedAt: null, objective: '', ambient: 'library', soundEnabled: true };
}

function readTimer(key: string): FocusTimerState {
  const fallback = defaultTimer();
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const value = JSON.parse(raw) as Partial<FocusTimerState>;
    const phase: FocusPhase = value.phase === 'shortBreak' || value.phase === 'longBreak' ? value.phase : 'focus';
    const focusMinutes = DURATION_OPTIONS.includes(Number(value.focusMinutes)) ? Number(value.focusMinutes) : 25;
    const endsAt = typeof value.endsAt === 'number' ? value.endsAt : null;
    const running = Boolean(value.running && endsAt);
    const remainingSeconds = running && endsAt ? Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)) : Math.max(0, Math.min(3600, Number(value.remainingSeconds) || (phase === 'focus' ? focusMinutes * 60 : PHASE_DURATION[phase])));
    return {
      phase, focusMinutes, remainingSeconds, running, endsAt: running ? endsAt : null,
      startedAt: typeof value.startedAt === 'number' ? value.startedAt : null,
      objective: typeof value.objective === 'string' ? value.objective.slice(0, 140) : '',
      ambient: ['library', 'rain', 'forest', 'space'].includes(String(value.ambient)) ? value.ambient as FocusAmbient : 'library',
      soundEnabled: value.soundEnabled !== false,
    };
  } catch { return fallback; }
}

function formatTime(totalSeconds: number): string {
  const minutes = Math.floor(Math.max(0, totalSeconds) / 60).toString().padStart(2, '0');
  const seconds = (Math.max(0, totalSeconds) % 60).toString().padStart(2, '0');
  return `${minutes}:${seconds}`;
}

function sameLocalDay(dateValue: string, reference = new Date()): boolean {
  const date = new Date(dateValue);
  return !Number.isNaN(date.getTime()) && date.getFullYear() === reference.getFullYear() && date.getMonth() === reference.getMonth() && date.getDate() === reference.getDate();
}

export default function FocusView({ workspaceId, workspaceTitle, sessions, onSessionComplete }: Props) {
  const storageKey = `aura-focus-timer-v1-${workspaceId}`;
  const [timer, setTimer] = useState<FocusTimerState>(() => readTimer(storageKey));
  const [notice, setNotice] = useState('');
  const finishedEndRef = useRef<number | null>(null);

  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify(timer)); } catch { /* El reloj sigue funcionando aunque el almacenamiento esté bloqueado. */ }
  }, [storageKey, timer]);

  useEffect(() => {
    if (!timer.running || !timer.endsAt) return;
    const endAt = timer.endsAt;
    let finished = false;
    const interval = window.setInterval(() => {
      const secondsLeft = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      if (secondsLeft > 0) {
        setTimer((current) => current.endsAt === endAt && current.remainingSeconds !== secondsLeft ? { ...current, remainingSeconds: secondsLeft } : current);
        return;
      }
      if (finished || finishedEndRef.current === endAt) return;
      finished = true;
      finishedEndRef.current = endAt;
      if (timer.phase === 'focus') {
        const startedAt = timer.startedAt ?? (endAt - timer.focusMinutes * 60_000);
        onSessionComplete({
          id: globalThis.crypto?.randomUUID?.() ?? `focus-${Date.now()}`,
          startedAt: new Date(startedAt).toISOString(),
          completedAt: new Date().toISOString(),
          durationMinutes: timer.focusMinutes,
          objective: timer.objective.trim(),
          ambient: timer.ambient,
        });
        const completedCount = sessions.filter((session) => sameLocalDay(session.startedAt)).length + 1;
        const nextPhase: FocusPhase = completedCount % 4 === 0 ? 'longBreak' : 'shortBreak';
        setNotice(nextPhase === 'longBreak' ? '¡Cuatro sesiones completadas! Te ganaste un descanso largo.' : '¡Sesión completada! Tómate cinco minutos.');
        if (timer.soundEnabled) playFocusChime();
        setTimer((current) => current.endsAt === endAt ? { ...current, phase: nextPhase, remainingSeconds: PHASE_DURATION[nextPhase], running: false, endsAt: null, startedAt: null } : current);
      } else {
        setNotice('Descanso terminado. Cuando quieras, vuelve a concentrarte.');
        if (timer.soundEnabled) playFocusChime();
        setTimer((current) => current.endsAt === endAt ? { ...current, phase: 'focus', remainingSeconds: current.focusMinutes * 60, running: false, endsAt: null, startedAt: null } : current);
      }
    }, 250);
    return () => window.clearInterval(interval);
  }, [timer.running, timer.endsAt, timer.phase, timer.focusMinutes, timer.objective, timer.ambient, timer.soundEnabled, sessions.length, onSessionComplete]);

  const phaseTotal = timer.phase === 'focus' ? timer.focusMinutes * 60 : PHASE_DURATION[timer.phase] * 60;
  const progress = phaseTotal > 0 ? Math.min(1, Math.max(0, 1 - timer.remainingSeconds / phaseTotal)) : 0;
  const todaySessions = useMemo(() => sessions.filter((session) => sameLocalDay(session.startedAt)), [sessions]);
  const todayMinutes = todaySessions.reduce((total, session) => total + session.durationMinutes, 0);
  const totalMinutes = sessions.reduce((total, session) => total + session.durationMinutes, 0);
  const phaseLabel = timer.phase === 'focus' ? 'TIEMPO DE CONCENTRACIÓN' : timer.phase === 'shortBreak' ? 'DESCANSO CORTO' : 'DESCANSO LARGO';

  const startTimer = useCallback(() => {
    setNotice('');
    const now = Date.now();
    const remaining = timer.remainingSeconds > 0 ? timer.remainingSeconds : (timer.phase === 'focus' ? timer.focusMinutes * 60 : PHASE_DURATION[timer.phase] * 60);
    setTimer((current) => ({
      ...current,
      remainingSeconds: remaining,
      running: true,
      endsAt: now + remaining * 1000,
      startedAt: current.phase === 'focus' ? current.startedAt ?? now : null,
    }));
  }, [timer.remainingSeconds, timer.phase, timer.focusMinutes]);

  const pauseTimer = useCallback(() => {
    setTimer((current) => {
      if (!current.endsAt) return { ...current, running: false };
      return { ...current, running: false, remainingSeconds: Math.max(0, Math.ceil((current.endsAt - Date.now()) / 1000)), endsAt: null };
    });
  }, []);

  const resetTimer = useCallback(() => {
    const duration = timer.phase === 'focus' ? timer.focusMinutes * 60 : PHASE_DURATION[timer.phase] * 60;
    setTimer((current) => ({ ...current, running: false, remainingSeconds: duration, endsAt: null, startedAt: null }));
    setNotice('Temporizador reiniciado.');
  }, [timer.phase, timer.focusMinutes]);

  const choosePhase = (phase: FocusPhase) => {
    if (timer.running) pauseTimer();
    setTimer((current) => ({ ...current, phase, running: false, endsAt: null, startedAt: null, remainingSeconds: (phase === 'focus' ? current.focusMinutes : PHASE_DURATION[phase]) * 60 }));
    setNotice('');
  };

  const chooseFocusDuration = (minutes: number) => {
    if (timer.running || timer.phase !== 'focus') return;
    setTimer((current) => ({ ...current, focusMinutes: minutes, remainingSeconds: minutes * 60, startedAt: null }));
  };

  return (
    <div className="focus-view">
      <header className="focus-header">
        <div className="focus-brand-mark"><Timer size={21} /></div>
        <div className="focus-header-copy">
          <span className="eyebrow">AURA FOCUS · TU ESPACIO DE CONCENTRACIÓN</span>
          <h2>Entra en modo enfoque</h2>
          <p>{workspaceTitle ? `Sesión vinculada a ${workspaceTitle}` : 'Dedica un momento a lo que importa.'}</p>
        </div>
        <div className="focus-session-count"><Zap size={15} /><strong>{todaySessions.length}</strong><span>hoy</span></div>
      </header>

      <div className="focus-layout">
        <section className={`focus-timer-card focus-scene-${timer.ambient}`} aria-label="Temporizador de concentración">
          <div className="focus-scene-glow focus-scene-glow-one" /><div className="focus-scene-glow focus-scene-glow-two" />
          <div className="focus-phase-switch" role="group" aria-label="Tipo de temporizador">
            <button type="button" className={timer.phase === 'focus' ? 'focus-phase-active' : ''} onClick={() => choosePhase('focus')}><Target size={14} /> Enfoque</button>
            <button type="button" className={timer.phase === 'shortBreak' ? 'focus-phase-active' : ''} onClick={() => choosePhase('shortBreak')}><Coffee size={14} /> Pausa</button>
            <button type="button" className={timer.phase === 'longBreak' ? 'focus-phase-active' : ''} onClick={() => choosePhase('longBreak')}><Moon size={14} /> Descanso</button>
          </div>

          <div className="focus-clock-wrap">
            <svg className="focus-clock-ring" viewBox="0 0 260 260" role="img" aria-label={`Tiempo restante ${formatTime(timer.remainingSeconds)}`}>
              <circle className="focus-clock-track" cx="130" cy="130" r="112" />
              <circle className="focus-clock-progress" cx="130" cy="130" r="112" style={{ strokeDasharray: `${2 * Math.PI * 112}`, strokeDashoffset: `${2 * Math.PI * 112 * (1 - progress)}` }} />
            </svg>
            <div className="focus-clock-center">
              <span>{phaseLabel}</span>
              <strong>{formatTime(timer.remainingSeconds)}</strong>
              <small>{timer.running ? 'Respira. Sigue a tu ritmo.' : 'Un paso a la vez.'}</small>
            </div>
          </div>

          <div className="focus-timer-actions">
            {timer.running ? <button type="button" className="focus-main-action" onClick={pauseTimer}><Pause size={17} fill="currentColor" /> Pausar</button> : <button type="button" className="focus-main-action" onClick={startTimer}><Play size={17} fill="currentColor" /> {timer.remainingSeconds === phaseTotal ? 'Comenzar sesión' : 'Continuar'}</button>}
            <button type="button" className="focus-reset-action" onClick={resetTimer} aria-label="Reiniciar temporizador" title="Reiniciar"><RotateCcw size={17} /></button>
          </div>
          {notice && <div className="focus-notice" role="status"><CheckCircle2 size={15} />{notice}</div>}
        </section>

        <aside className="focus-settings-card">
          <div className="focus-section-heading"><div><span className="eyebrow">PREPARA TU SESIÓN</span><h3>Tu objetivo de hoy</h3></div><Target size={19} /></div>
          <label className="focus-objective-label" htmlFor="focus-objective">¿En qué vas a concentrarte?</label>
          <input id="focus-objective" className="focus-objective-input" value={timer.objective} onChange={(event) => setTimer((current) => ({ ...current, objective: event.target.value.slice(0, 140) }))} maxLength={140} placeholder="Ej. Repasar fisiología cardíaca" />

          <div className="focus-setting-block">
            <div className="focus-setting-title"><strong>Duración del enfoque</strong><span>minutos</span></div>
            <div className="focus-duration-options">{DURATION_OPTIONS.map((minutes) => <button type="button" key={minutes} disabled={timer.running || timer.phase !== 'focus'} className={timer.focusMinutes === minutes ? 'focus-duration-active' : ''} onClick={() => chooseFocusDuration(minutes)}>{minutes}</button>)}</div>
          </div>

          <div className="focus-setting-block">
            <div className="focus-setting-title"><strong>Ambiente visual</strong><span>elige tu atmósfera</span></div>
            <div className="focus-ambient-options">{AMBIENTS.map(({ id, name, icon: Icon, subtitle }) => <button type="button" key={id} className={`focus-ambient-option focus-ambient-option-${id} ${timer.ambient === id ? 'focus-ambient-active' : ''}`} onClick={() => setTimer((current) => ({ ...current, ambient: id }))} aria-pressed={timer.ambient === id}><Icon size={16} /><span><strong>{name}</strong><small>{subtitle}</small></span></button>)}</div>
          </div>

          <button type="button" className={`focus-sound-toggle ${timer.soundEnabled ? 'focus-sound-on' : ''}`} onClick={() => setTimer((current) => ({ ...current, soundEnabled: !current.soundEnabled }))}>{timer.soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}<span>Aviso sonoro al finalizar</span><span className="focus-sound-state">{timer.soundEnabled ? 'Activado' : 'Silenciado'}</span></button>
        </aside>
      </div>

      <section className="focus-progress-grid" aria-label="Estadísticas de concentración">
        <article className="focus-stat-card"><span className="focus-stat-icon"><Clock3 size={17} /></span><div><strong>{todayMinutes}</strong><span>Minutos hoy</span></div></article>
        <article className="focus-stat-card"><span className="focus-stat-icon"><CheckCircle2 size={17} /></span><div><strong>{todaySessions.length}</strong><span>Sesiones completadas hoy</span></div></article>
        <article className="focus-stat-card"><span className="focus-stat-icon"><TrendingUp size={17} /></span><div><strong>{totalMinutes}</strong><span>Minutos acumulados</span></div></article>
      </section>

      <section className="focus-history-card">
        <div className="focus-section-heading"><div><span className="eyebrow">TU CONSTANCIA</span><h3>Sesiones recientes</h3></div><span className="focus-history-total">{sessions.length} registradas</span></div>
        {sessions.length ? <div className="focus-history-list">{[...sessions].sort((a, b) => b.completedAt.localeCompare(a.completedAt)).slice(0, 5).map((session) => <article className="focus-history-row" key={session.id}><span className={`focus-history-ambient focus-scene-${session.ambient}`}>{session.ambient === 'forest' ? <Leaf size={16} /> : session.ambient === 'rain' ? <CloudRain size={16} /> : session.ambient === 'space' ? <Sparkles size={16} /> : <BookOpen size={16} />}</span><div className="focus-history-copy"><strong>{session.objective || 'Sesión de concentración'}</strong><small>{new Date(session.completedAt).toLocaleString('es', { dateStyle: 'medium', timeStyle: 'short' })}</small></div><span className="focus-history-duration">{session.durationMinutes} min</span></article>)}</div> : <div className="focus-empty-history"><div><Timer size={21} /></div><strong>Aún no hay sesiones registradas</strong><p>Completa tu primer bloque de concentración y aparecerá aquí.</p></div>}
      </section>

      <p className="focus-footer-note">Tus sesiones se guardan con este espacio de estudio y se sincronizan con tu cuenta cuando utilizas la nube.</p>
    </div>
  );
}

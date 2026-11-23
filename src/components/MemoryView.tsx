import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, BrainCircuit, Check, CheckCircle2, Clock3, Edit3, Flame, Layers3, Plus, RotateCcw, Sparkles, Trash2, X } from 'lucide-react';
import type { FormEvent } from 'react';
import type { MemoryCard, MemoryRating } from '../types';
import { scheduleMemoryCard } from '../lib/memory';

type MemoryViewProps = {
  title: string;
  cards: MemoryCard[];
  onGenerate: () => void;
  onCreate: (front: string, back: string) => void;
  onUpdate: (card: MemoryCard) => void;
  onDelete: (cardId: string) => void;
};

const ratingLabels: { value: MemoryRating; label: string; hint: string }[] = [
  { value: 'again', label: 'Otra vez', hint: '10 min' },
  { value: 'hard', label: 'Difícil', hint: 'Con esfuerzo' },
  { value: 'good', label: 'Bien', hint: 'Lo recordé' },
  { value: 'easy', label: 'Fácil', hint: 'Sin esfuerzo' },
];

function dueLabel(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Pendiente';
  const delta = date.getTime() - Date.now();
  if (delta <= 0) return 'Pendiente ahora';
  if (delta < 60 * 60 * 1000) return `En ${Math.max(1, Math.round(delta / 60000))} min`;
  if (delta < 24 * 60 * 60 * 1000) return `En ${Math.ceil(delta / 3600000)} h`;
  return `En ${Math.ceil(delta / 86400000)} días`;
}

export default function MemoryView({ title, cards, onGenerate, onCreate, onUpdate, onDelete }: MemoryViewProps) {
  const [sessionQueue, setSessionQueue] = useState<string[] | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [editing, setEditing] = useState<MemoryCard | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const [sessionTotal, setSessionTotal] = useState(0);
  const now = Date.now();
  const dueCards = useMemo(() => cards.filter((card) => new Date(card.dueAt).getTime() <= now).sort((a, b) => a.dueAt.localeCompare(b.dueAt)), [cards, now]);
  const mastered = cards.filter((card) => card.repetitions >= 3).length;
  const currentCard = sessionQueue?.length ? cards.find((card) => card.id === sessionQueue[0]) : undefined;
  const sessionDone = sessionQueue !== null && sessionQueue.length === 0;

  const startSession = (all = false) => {
    const queue = (all ? cards : dueCards).map((card) => card.id);
    setSessionQueue(queue);
    setSessionTotal(queue.length);
    setFlipped(false);
    setListOpen(false);
  };

  const rateCurrent = (rating: MemoryRating) => {
    if (!currentCard) return;
    onUpdate(scheduleMemoryCard(currentCard, rating));
    setSessionQueue((current) => current ? current.slice(1) : null);
    setFlipped(false);
  };

  const submitForm = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!front.trim() || !back.trim()) return;
    if (editing) onUpdate({ ...editing, front: front.trim(), back: back.trim() });
    else onCreate(front.trim(), back.trim());
    setFront(''); setBack(''); setEditing(null); setShowForm(false);
  };

  const beginEdit = (card: MemoryCard) => { setEditing(card); setFront(card.front); setBack(card.back); setShowForm(true); };
  const closeForm = () => { setShowForm(false); setEditing(null); setFront(''); setBack(''); };

  return (
    <div className="memory-view content-view">
      <div className="memory-hero">
        <div className="memory-hero-copy">
          <span className="eyebrow">AURA MEMORY · RECUERDO ACTIVO</span>
          <h2>Aprende hoy. Recuerda mañana.</h2>
          <p>Tarjetas de estudio creadas a partir de los conceptos de «{title || 'tu espacio'}». Repasa en intervalos para reforzar lo que aprendes.</p>
        </div>
        <div className="memory-hero-mark"><BrainCircuit size={34}/><span>MEMORY</span></div>
      </div>

      <div className="memory-stats-grid">
        <article className="memory-stat"><span className="memory-stat-icon"><Clock3 size={17}/></span><strong>{dueCards.length}</strong><small>Por repasar</small></article>
        <article className="memory-stat"><span className="memory-stat-icon"><Layers3 size={17}/></span><strong>{cards.length}</strong><small>Tarjetas creadas</small></article>
        <article className="memory-stat"><span className="memory-stat-icon"><CheckCircle2 size={17}/></span><strong>{mastered}</strong><small>En consolidación</small></article>
        <article className="memory-stat"><span className="memory-stat-icon"><Flame size={17}/></span><strong>{cards.length ? Math.round(mastered / cards.length * 100) : 0}%</strong><small>Progreso del mazo</small></article>
      </div>

      {sessionQueue === null ? (
        <>
          <section className="memory-start-card">
            <div className="memory-start-copy"><span className="eyebrow">TU SESIÓN DE REPASO</span><h3>{dueCards.length ? 'Tienes conocimientos que reforzar' : cards.length ? '¡Estás al día!' : 'Construye tu primer mazo'}</h3><p>{dueCards.length ? `${dueCards.length} tarjetas están listas para repasar. Una sesión corta puede ayudarte a fijar los conceptos.` : cards.length ? 'No tienes tarjetas pendientes por ahora. Puedes practicar el mazo completo o añadir tarjetas nuevas.' : 'Convierte automáticamente los conceptos de este mapa en tarjetas de pregunta y respuesta.'}</p></div>
            <div className="memory-start-actions">
              {cards.length === 0 ? <button className="primary-button" onClick={onGenerate} disabled={false}><Sparkles size={16}/> Crear tarjetas desde el mapa</button> : <>
                <button className="primary-button" onClick={() => startSession(false)} disabled={!dueCards.length}><BrainCircuit size={16}/> Repasar pendientes ({dueCards.length})</button>
                <button className="secondary-button" onClick={() => startSession(true)}><RotateCcw size={15}/> Practicar todo el mazo</button>
              </>}
              <div className="memory-secondary-actions"><button className="memory-text-action" onClick={() => setShowForm(true)}><Plus size={15}/> Añadir tarjeta</button><button className="memory-text-action" onClick={onGenerate} disabled={!cards.length}><Sparkles size={15}/> Actualizar desde el mapa</button></div>
            </div>
          </section>
          <div className="memory-library-heading"><div><span className="eyebrow">BIBLIOTECA PERSONAL</span><h3>Tus tarjetas</h3></div><button className="quiet-button" onClick={() => setListOpen((value) => !value)}>{listOpen ? 'Ocultar tarjetas' : `Ver tarjetas (${cards.length})`}</button></div>
          {listOpen && <div className="memory-card-list">{cards.length ? cards.map((card) => <article className="memory-list-card" key={card.id}><div className="memory-list-card-content"><span>{card.sourceNodeId ? 'DESDE TU MAPA' : 'TARJETA PERSONAL'}</span><strong>{card.front}</strong><p>{card.back}</p><small>{dueLabel(card.dueAt)}</small></div><div className="memory-list-actions"><button className="icon-button" title="Editar tarjeta" onClick={() => beginEdit(card)}><Edit3 size={15}/></button><button className="icon-button" title="Eliminar tarjeta" onClick={() => { if (window.confirm('¿Eliminar esta tarjeta de estudio?')) onDelete(card.id); }}><Trash2 size={15}/></button></div></article>) : <p className="memory-empty-note">Aún no hay tarjetas en este mazo.</p>}</div>}
        </>
      ) : sessionDone ? (
        <section className="memory-session-complete"><span className="memory-complete-icon"><CheckCircle2 size={34}/></span><span className="eyebrow">SESIÓN COMPLETADA</span><h3>¡Buen trabajo!</h3><p>Terminaste las tarjetas de esta sesión. Vuelve más tarde para continuar reforzando la memoria.</p><div className="memory-complete-actions"><button className="primary-button" onClick={() => setSessionQueue(null)}>Volver a Aura Memory</button><button className="secondary-button" onClick={() => startSession(true)}>Practicar todo el mazo</button></div></section>
      ) : currentCard ? (
        <section className="memory-session">
          <div className="memory-session-top"><button className="quiet-button" onClick={() => { setSessionQueue(null); setFlipped(false); }}><ArrowLeft size={15}/> Salir de la sesión</button><span>{sessionTotal - (sessionQueue?.length ?? 0)} / {sessionTotal} revisadas</span></div>
          <div className="memory-session-progress"><span style={{ width: `${sessionTotal ? (sessionTotal - (sessionQueue?.length ?? 0)) / sessionTotal * 100 : 0}%` }}/></div>
          <button type="button" className={`memory-flashcard ${flipped ? 'memory-flashcard-flipped' : ''}`} onClick={() => setFlipped((value) => !value)} aria-label={flipped ? 'Mostrar pregunta' : 'Revelar respuesta'}>
            <span className="memory-card-side-label">{flipped ? 'RESPUESTA' : 'PREGUNTA'}</span><strong>{flipped ? currentCard.back : currentCard.front}</strong><span className="memory-flip-hint">{flipped ? 'Toca para volver a la pregunta' : 'Toca la tarjeta para revelar la respuesta'}</span>
          </button>
          {!flipped ? <div className="memory-reveal-row"><span>Piensa tu respuesta antes de revelarla.</span><button className="primary-button" onClick={() => setFlipped(true)}>Revelar respuesta <ArrowRight size={15}/></button></div> : <div className="memory-rating-panel"><p>¿Qué tan fácil fue recordarlo?</p><div className="memory-rating-buttons">{ratingLabels.map((rating) => <button key={rating.value} className={`memory-rating memory-rating-${rating.value}`} onClick={() => rateCurrent(rating.value)}><strong>{rating.label}</strong><small>{rating.hint}</small></button>)}</div></div>}
        </section>
      ) : <p className="memory-empty-note">No hay tarjetas disponibles en esta sesión.</p>}

      {showForm && <div className="memory-form-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeForm(); }}><form className="memory-form" onSubmit={submitForm} role="dialog" aria-modal="true" aria-labelledby="memory-form-title"><div className="memory-form-heading"><div><span className="eyebrow">BIBLIOTECA DE AURA MEMORY</span><h3 id="memory-form-title">{editing ? 'Editar tarjeta' : 'Nueva tarjeta'}</h3></div><button type="button" className="icon-button" onClick={closeForm} aria-label="Cerrar"><X size={18}/></button></div><label htmlFor="memory-front">Pregunta</label><textarea id="memory-front" value={front} onChange={(event) => setFront(event.target.value)} rows={3} maxLength={1200} placeholder="Ej. ¿Cuál es el mecanismo de acción...?" required/><label htmlFor="memory-back">Respuesta</label><textarea id="memory-back" value={back} onChange={(event) => setBack(event.target.value)} rows={5} maxLength={6000} placeholder="Escribe una respuesta clara y completa..." required/><div className="memory-form-footer"><button type="button" className="secondary-button" onClick={closeForm}>Cancelar</button><button type="submit" className="primary-button"><Check size={15}/> Guardar tarjeta</button></div></form></div>}
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { Bot, BookOpen, Eraser, Lightbulb, LoaderCircle, Send, Sparkles, UserRound } from 'lucide-react';
import type { FormEvent, KeyboardEvent } from 'react';
import type { TutorMessage } from '../types';

type TutorViewProps = {
  title: string;
  messages: TutorMessage[];
  contextWords: number;
  loading: boolean;
  cloudEnabled: boolean;
  onSend: (question: string) => Promise<void>;
  onClear: () => void;
};

const suggestions = [
  'Explícame este tema desde cero.',
  '¿Cuáles son los conceptos más importantes?',
  'Dame un ejemplo práctico.',
  'Hazme tres preguntas para comprobar si entendí.',
];

function basisLabel(basis: TutorMessage['basis']): string {
  if (basis === 'complementary') return 'Explicación complementaria';
  if (basis === 'not_in_material') return 'No aparece en tus apuntes';
  if (basis === 'error') return 'No se pudo completar';
  return 'Basado en tu material';
}

export default function TutorView({ title, messages, contextWords, loading, cloudEnabled, onSend, onClear }: TutorViewProps) {
  const [draft, setDraft] = useState('');
  const threadEndRef = useRef<HTMLDivElement>(null);
  const hasMessages = messages.length > 0;

  useEffect(() => { threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages, loading]);

  const submit = async (value = draft) => {
    const question = value.trim();
    if (!question || loading || !cloudEnabled) return;
    setDraft('');
    await onSend(question);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); void submit(); };
  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void submit(); }
  };

  return (
    <div className="tutor-view">
      <div className="tutor-topbar">
        <div className="tutor-brand-mark"><Bot size={23}/></div>
        <div className="tutor-topbar-copy">
          <span className="eyebrow">AURA AI · TUTOR DE ESTUDIO</span>
          <h2>{title || 'Tu espacio de aprendizaje'}</h2>
          <p>{contextWords.toLocaleString('es')} palabras disponibles como contexto</p>
        </div>
        {hasMessages && <button className="tutor-clear-button" type="button" onClick={onClear} title="Limpiar conversación" disabled={loading}><Eraser size={15}/><span>Limpiar</span></button>}
      </div>

      {!hasMessages ? (
        <div className="tutor-empty-state">
          <div className="tutor-empty-orbit"><span/><span/><Bot size={35}/></div>
          <span className="eyebrow">TU COMPAÑERO DE ESTUDIO</span>
          <h3>Hola, soy Aura AI.</h3>
          <p>Puedo ayudarte a comprender este tema, relacionar conceptos y practicar lo que estás aprendiendo. Primero utilizaré el material de este espacio y te avisaré cuando aporte una explicación complementaria.</p>
          <div className="tutor-suggestion-grid">
            {suggestions.map((suggestion) => <button key={suggestion} type="button" onClick={() => void submit(suggestion)} disabled={!cloudEnabled || loading}><Sparkles size={14}/>{suggestion}</button>)}
          </div>
        </div>
      ) : (
        <div className="tutor-thread" aria-live="polite">
          <div className="tutor-thread-note"><BookOpen size={13}/> Aura AI tiene en contexto el material de este espacio y los últimos mensajes de la conversación.</div>
          {messages.map((message) => (
            <article className={`tutor-message tutor-message-${message.role}`} key={message.id}>
              <div className="tutor-message-avatar">{message.role === 'assistant' ? <Bot size={17}/> : <UserRound size={16}/>}</div>
              <div className="tutor-message-body">
                <div className="tutor-message-meta"><strong>{message.role === 'assistant' ? 'Aura AI' : 'Tú'}</strong>{message.role === 'assistant' && message.basis && <span className={`tutor-basis tutor-basis-${message.basis}`}>{basisLabel(message.basis)}</span>}</div>
                <p>{message.content}</p>
              </div>
            </article>
          ))}
          {loading && <div className="tutor-thinking"><LoaderCircle size={16} className="tutor-spinner"/> Aura está pensando...</div>}
          <div ref={threadEndRef}/>
        </div>
      )}

      <div className="tutor-composer-wrap">
        {!cloudEnabled && <div className="tutor-cloud-warning">Inicia sesión y configura la conexión en la nube para conversar con Aura AI.</div>}
        {cloudEnabled && <div className="tutor-quota-note"><Lightbulb size={13}/> Cada consulta consume 1 de las 10 solicitudes diarias compartidas de IA (mapas, exámenes y tutor).</div>}
        <form className="tutor-composer" onSubmit={handleSubmit}>
          <textarea value={draft} onChange={(event) => setDraft(event.target.value.slice(0, 1200))} onKeyDown={handleKeyDown} placeholder="Pregúntale algo sobre este tema..." rows={2} maxLength={1200} disabled={!cloudEnabled || loading} aria-label="Pregunta para Aura AI"/>
          <div className="tutor-composer-footer"><span>Enter para enviar · Shift + Enter para nueva línea</span><button className="primary-button" type="submit" disabled={!cloudEnabled || loading || !draft.trim()}><Send size={15}/> Enviar</button></div>
        </form>
        <p className="tutor-disclaimer">Aura AI puede equivocarse. Contrasta la información con tus apuntes y fuentes académicas.</p>
      </div>
    </div>
  );
}

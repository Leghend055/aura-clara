import { supabase } from './supabase';
import type { TutorBasis, TutorMessage } from '../types';

export type TutorAnswer = { answer: string; basis: Exclude<TutorBasis, 'error'> };

export function parseTutorMessages(value: unknown): TutorMessage[] {
  if (!Array.isArray(value)) return [];
  return value.slice(-40).flatMap((item: unknown) => {
    if (!item || typeof item !== 'object') return [];
    const candidate = item as Partial<TutorMessage>;
    if ((candidate.role !== 'user' && candidate.role !== 'assistant') || typeof candidate.content !== 'string') return [];
    const basis = ['material', 'complementary', 'not_in_material', 'error'].includes(String(candidate.basis))
      ? candidate.basis as TutorBasis
      : undefined;
    return [{
      id: typeof candidate.id === 'string' ? candidate.id.slice(0, 100) : `tutor-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      role: candidate.role,
      content: candidate.content.slice(0, 12000),
      createdAt: typeof candidate.createdAt === 'string' ? candidate.createdAt : new Date().toISOString(),
      basis,
    }];
  });
}

export async function askAuraTutor(args: {
  title: string;
  content: string;
  question: string;
  history: Pick<TutorMessage, 'role' | 'content'>[];
}): Promise<TutorAnswer> {
  if (!supabase) throw new Error('La conexión en la nube no está configurada.');
  const content = args.content.trim().slice(0, 12000);
  const question = args.question.trim().slice(0, 1200);
  if (content.length < 40) throw new Error('Este espacio todavía no tiene suficiente material. Añade apuntes o genera un mapa con explicaciones.');
  if (question.length < 2) throw new Error('Escribe una pregunta para Aura AI.');

  const history = args.history.slice(-4).map((message) => ({
    role: message.role,
    content: message.content.slice(0, 800),
  }));
  const { data, error } = await supabase.functions.invoke('generate-study-content', {
    body: {
      action: 'tutor',
      title: args.title.trim().slice(0, 120),
      content,
      question,
      history,
    },
  });

  if (error) {
    let detail = error.message || 'Aura AI no respondió.';
    const response = (error as { context?: Response }).context;
    if (response instanceof Response) {
      try {
        const payload = await response.clone().json();
        if (typeof payload?.error === 'string' && payload.error.trim()) detail = payload.error;
      } catch { /* Mantiene el mensaje original si la respuesta no es JSON. */ }
    }
    throw new Error(detail);
  }

  const answer = typeof data?.answer === 'string' ? data.answer.trim() : '';
  const allowed: TutorAnswer['basis'][] = ['material', 'complementary', 'not_in_material'];
  const basis = allowed.includes(data?.basis) ? data.basis as TutorAnswer['basis'] : 'material';
  if (answer.length < 8) throw new Error('Aura AI devolvió una respuesta incompleta. Inténtalo nuevamente.');
  return { answer: answer.slice(0, 12000), basis };
}

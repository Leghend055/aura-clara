import type { MemoryCard, MemoryRating, StudyNode } from '../types';
export type { MemoryCard, MemoryRating } from '../types';

function makeId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `card-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function safeIsoDate(value: unknown, fallback: string): string {
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) return fallback;
  return new Date(value).toISOString();
}

export function parseMemoryCards(value: unknown): MemoryCard[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item): MemoryCard[] => {
    if (!item || typeof item !== 'object') return [];
    const card = item as Partial<MemoryCard>;
    if (typeof card.id !== 'string' || typeof card.front !== 'string' || typeof card.back !== 'string') return [];
    if (!card.front.trim() || !card.back.trim()) return [];
    const rating = ['again', 'hard', 'good', 'easy'].includes(String(card.lastRating)) ? card.lastRating as MemoryRating : undefined;
    return [{
      id: card.id,
      ...(typeof card.sourceNodeId === 'string' ? { sourceNodeId: card.sourceNodeId } : {}),
      front: card.front.slice(0, 1200),
      back: card.back.slice(0, 6000),
      createdAt: safeIsoDate(card.createdAt, new Date().toISOString()),
      dueAt: safeIsoDate(card.dueAt, new Date().toISOString()),
      intervalDays: Number.isFinite(card.intervalDays) ? Math.max(0, Number(card.intervalDays)) : 0,
      easeFactor: Number.isFinite(card.easeFactor) ? Math.min(3.2, Math.max(1.3, Number(card.easeFactor))) : 2.5,
      repetitions: Number.isFinite(card.repetitions) ? Math.max(0, Number(card.repetitions)) : 0,
      lapses: Number.isFinite(card.lapses) ? Math.max(0, Number(card.lapses)) : 0,
      ...(typeof card.lastReviewedAt === 'string' && Number.isFinite(Date.parse(card.lastReviewedAt)) ? { lastReviewedAt: new Date(card.lastReviewedAt).toISOString() } : {}),
      ...(rating ? { lastRating: rating } : {}),
    }];
  });
}

export function createMemoryCard(front: string, back: string): MemoryCard {
  const now = new Date().toISOString();
  return { id: makeId(), front: front.trim(), back: back.trim(), createdAt: now, dueAt: now, intervalDays: 0, easeFactor: 2.5, repetitions: 0, lapses: 0 };
}

export function createMemoryCardsFromNodes(nodes: StudyNode[], existing: MemoryCard[]): MemoryCard[] {
  const now = new Date().toISOString();
  const existingByNode = new Map(existing.filter((card) => card.sourceNodeId).map((card) => [card.sourceNodeId as string, card]));
  const eligibleNodes = nodes.filter((node) => node.data.kind !== 'root');
  const generated = eligibleNodes.flatMap((node): MemoryCard[] => {
    const description = node.data.description.trim();
    const summary = node.data.summary.filter(Boolean);
    const answer = [description, ...(summary.length ? ['Puntos clave:', ...summary.map((point) => `• ${point}`)] : [])].filter(Boolean).join('\n\n');
    if (!answer.trim()) return [];
    const previous = existingByNode.get(node.id);
    return [{
      id: previous?.id ?? makeId(),
      sourceNodeId: node.id,
      front: `¿Cómo explicarías «${node.data.title}» con tus propias palabras?`,
      back: answer,
      createdAt: previous?.createdAt ?? now,
      dueAt: previous?.dueAt ?? now,
      intervalDays: previous?.intervalDays ?? 0,
      easeFactor: previous?.easeFactor ?? 2.5,
      repetitions: previous?.repetitions ?? 0,
      lapses: previous?.lapses ?? 0,
      ...(previous?.lastReviewedAt ? { lastReviewedAt: previous.lastReviewedAt } : {}),
      ...(previous?.lastRating ? { lastRating: previous.lastRating } : {}),
    }];
  });
  const existingManual = existing.filter((card) => !card.sourceNodeId);
  const existingOrphaned = existing.filter((card) => card.sourceNodeId && !eligibleNodes.some((node) => node.id === card.sourceNodeId));
  return [...generated, ...existingManual, ...existingOrphaned];
}

export function scheduleMemoryCard(card: MemoryCard, rating: MemoryRating, now = new Date()): MemoryCard {
  const next = { ...card, lastReviewedAt: now.toISOString(), lastRating: rating };
  let intervalDays = card.intervalDays;
  let repetitions = card.repetitions;
  let easeFactor = card.easeFactor;
  let dueAt: Date;

  if (rating === 'again') {
    intervalDays = 10 / (60 * 24);
    repetitions = 0;
    easeFactor = Math.max(1.3, easeFactor - 0.2);
    next.lapses = card.lapses + 1;
    dueAt = new Date(now.getTime() + 10 * 60 * 1000);
  } else {
    if (rating === 'hard') {
      intervalDays = Math.max(1, card.intervalDays * 1.2);
      easeFactor = Math.max(1.3, easeFactor - 0.15);
    } else if (rating === 'good') {
      intervalDays = card.repetitions === 0 ? 1 : card.repetitions === 1 ? 3 : Math.max(1, card.intervalDays * easeFactor);
    } else {
      intervalDays = card.repetitions === 0 ? 4 : Math.max(2, card.intervalDays * easeFactor * 1.3);
      easeFactor = Math.min(3.2, easeFactor + 0.15);
    }
    repetitions = card.repetitions + 1;
    dueAt = new Date(now.getTime() + intervalDays * 24 * 60 * 60 * 1000);
  }

  return { ...next, intervalDays, repetitions, easeFactor, dueAt: dueAt.toISOString() };
}

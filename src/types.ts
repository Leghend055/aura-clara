import type { Edge, Node } from '@xyflow/react';

export type NodeKind = 'root' | 'branch' | 'concept';
export type NodeSide = 'left' | 'right' | 'center';

export type StudyNodeData = {
  title: string;
  category: string;
  color: string;
  emoji: string;
  kind: NodeKind;
  side: NodeSide;
  description: string;
  summary: string[];
  sources: string[];
  completed: boolean;
  question: boolean;
  parentId?: string;
  sourceUrl?: string;
};

export type StudyNode = Node<StudyNodeData, 'study'>;
export type StudyEdge = Edge;

export type MemoryRating = 'again' | 'hard' | 'good' | 'easy';

export type TutorBasis = 'material' | 'complementary' | 'not_in_material' | 'error';

export type FocusAmbient = 'library' | 'rain' | 'forest' | 'space';

export type FocusSession = {
  id: string;
  startedAt: string;
  completedAt: string;
  durationMinutes: number;
  objective: string;
  ambient: FocusAmbient;
};

export type TutorMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  basis?: TutorBasis;
};

export type MemoryCard = {
  id: string;
  sourceNodeId?: string;
  front: string;
  back: string;
  createdAt: string;
  dueAt: string;
  intervalDays: number;
  easeFactor: number;
  repetitions: number;
  lapses: number;
  lastReviewedAt?: string;
  lastRating?: MemoryRating;
};

export type StudyMapFile = {
  schemaVersion: 1;
  title: string;
  exportedAt: string;
  nodes: StudyNode[];
  edges: StudyEdge[];
  sourceDocument?: string;
  flashcards?: MemoryCard[];
  focusSessions?: FocusSession[];
};

export type CategoryMeta = {
  name: string;
  color: string;
  tint: string;
  emoji: string;
};

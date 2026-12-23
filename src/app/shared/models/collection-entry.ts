import type { ItemSource } from './search-result';

export type ItemType = 'book' | 'film';

export type EntryStatus = 'quero' | 'em_andamento' | 'concluido' | 'abandonado';

export interface CollectionEntry {
  id: string;
  /** Ordem de entrada no acervo, mostrada na ficha. */
  number: number;
  source: ItemSource;
  externalId: string;
  type: ItemType;
  title: string;
  creators: string[];
  year: number | null;
  coverUrl: string | null;
  genres: string[];
  status: EntryStatus | null;
  /** Data no formato ISO (aaaa-mm-dd). */
  finishedOn: string | null;
  rating: number | null;
  opinion: string | null;
  /** Quando entrou no acervo (timestamp ISO). */
  addedAt: string;
}

/** O que a pessoa preenche ao adicionar ou editar. */
export type EntryInput = Pick<CollectionEntry, 'status' | 'finishedOn' | 'rating' | 'opinion'>;

/** Identifica o mesmo livro ou filme na busca e no acervo. */
export function itemKey(item: { source: ItemSource; externalId: string }): string {
  return `${item.source}:${item.externalId}`;
}

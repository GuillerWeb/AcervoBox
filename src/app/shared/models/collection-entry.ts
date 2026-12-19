export type ItemType = 'book' | 'film';

export type EntryStatus = 'quero' | 'em_andamento' | 'concluido' | 'abandonado';

export interface CollectionEntry {
  id: string;
  /** Ordem de entrada no acervo, mostrada na ficha. */
  number: number;
  type: ItemType;
  title: string;
  creators: string[];
  year: number | null;
  coverUrl: string | null;
  status: EntryStatus | null;
  /** Data no formato ISO (aaaa-mm-dd). */
  finishedOn: string | null;
  rating: number | null;
  opinion: string | null;
}

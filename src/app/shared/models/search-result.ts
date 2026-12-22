import type { ItemType } from './collection-entry';

export type ItemSource = 'tmdb' | 'google_books' | 'open_library';

/** Formato único dos resultados, qualquer que seja a API de origem. */
export interface SearchResult {
  type: ItemType;
  source: ItemSource;
  externalId: string;
  title: string;
  /** Só quando é diferente do título. */
  originalTitle: string | null;
  /** Autores do livro ou diretores do filme. */
  creators: string[];
  year: number | null;
  coverUrl: string | null;
  genres: string[];
}

export interface SearchPage {
  source: ItemSource;
  page: number;
  hasMore: boolean;
  results: SearchResult[];
}

export type SearchErrorCode =
  | 'empty'
  | 'too-long'
  | 'invalid-isbn'
  | 'invalid-year'
  | 'invalid-param'
  | 'missing-key'
  | 'upstream';

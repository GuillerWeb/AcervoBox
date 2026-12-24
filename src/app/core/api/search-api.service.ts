import { Injectable } from '@angular/core';
import { ItemType } from '../../shared/models/collection-entry';
import { BookGenreId } from '../../shared/models/book-genres';
import { ItemSource, SearchErrorCode, SearchPage } from '../../shared/models/search-result';

export interface SearchQuery {
  type: ItemType;
  text: string;
  /** Só para livros. */
  title: string;
  author: string;
  isbn: string;
  /** Só para filmes. */
  year: string;
  /** Filmes: código do TMDB, sozinho ou com texto. Livros: código de `BOOK_GENRES`, só sozinho. */
  genre: string;
  lang: string;
  page: number;
  /** Fonte da página anterior, para a seguinte continuar nela. */
  source: ItemSource | null;
}

export class SearchError extends Error {
  constructor(readonly code: SearchErrorCode) {
    super(code);
  }
}

/** Listas fixas de livros que a API conhece. */
export type BookList = 'brasil' | 'mundo' | 'fantasia' | 'cinema';

/** Faixas que a API monta: filmes da semana, uma lista de livros ou os populares de um gênero. */
export type FeaturedPath =
  'films' | `films?genre=${string}` | `books?lista=${BookList}` | `books?genre=${BookGenreId}`;

/** Código do erro. O `resource` pode embrulhar o erro original. */
export function searchErrorCode(error: Error): SearchErrorCode {
  const source = error instanceof SearchError ? error : error.cause;
  return source instanceof SearchError ? source.code : 'upstream';
}

const PATHS: Record<ItemType, string> = { book: 'books', film: 'films' };

/** Consulta as funções de /api, que guardam as chaves do TMDB e do Google Books. */
@Injectable({ providedIn: 'root' })
export class SearchApiService {
  search(query: SearchQuery, signal?: AbortSignal): Promise<SearchPage> {
    const { type, text, title, author, isbn, year, genre, lang, page, source } = query;
    const fields =
      type === 'book'
        ? { q: text, title, author, isbn, genre, lang, page: String(page), source: source ?? '' }
        : { q: text, genre, year, lang, page: String(page) };
    const params = new URLSearchParams(Object.entries(fields).filter(([, value]) => value));
    return this.get(`/api/search/${PATHS[type]}?${params}`, signal);
  }

  /** Uma das faixas mostradas antes da pessoa buscar. */
  featured(path: FeaturedPath, signal?: AbortSignal): Promise<SearchPage> {
    return this.get(`/api/featured/${path}`, signal);
  }

  private async get(url: string, signal?: AbortSignal): Promise<SearchPage> {
    let response: Response;
    let body: SearchPage | { error?: SearchErrorCode };
    try {
      response = await fetch(url, { signal });
      body = await response.json();
    } catch {
      throw new SearchError('upstream');
    }
    if (!response.ok || !('results' in body)) {
      throw new SearchError(('error' in body && body.error) || 'upstream');
    }
    return body;
  }
}

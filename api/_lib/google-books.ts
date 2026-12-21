import type { SearchPage, SearchResult } from '../../src/app/shared/models/search-result.js';
import { bookGenres } from './book-genres.js';
import { fetchJson, yearOf } from './http.js';

const PAGE_SIZE = 20;

export interface BookQuery {
  text: string;
  title: string;
  author: string;
  isbn: string;
  lang: string;
  page: number;
}

interface Volume {
  id: string;
  volumeInfo?: {
    title?: string;
    subtitle?: string;
    authors?: string[];
    publishedDate?: string;
    categories?: string[];
    imageLinks?: { thumbnail?: string };
    industryIdentifiers?: { type: string; identifier: string }[];
  };
}

interface VolumeSearch {
  totalItems?: number;
  items?: Volume[];
}

export async function searchGoogleBooks(query: BookQuery, key: string): Promise<SearchPage> {
  const start = (query.page - 1) * PAGE_SIZE;
  const url = new URL('https://www.googleapis.com/books/v1/volumes');
  url.searchParams.set('q', toTerms(query));
  url.searchParams.set('startIndex', String(start));
  url.searchParams.set('maxResults', String(PAGE_SIZE));
  url.searchParams.set('printType', 'books');
  // O servidor pode estar fora do Brasil, e o Google filtra o catálogo pelo país.
  url.searchParams.set('country', 'BR');
  if (query.lang) url.searchParams.set('langRestrict', query.lang.slice(0, 2));
  url.searchParams.set('key', key);

  const { items = [], totalItems = 0 } = await fetchJson<VolumeSearch>(url);
  return {
    source: 'google_books',
    page: query.page,
    hasMore: items.length > 0 && start + items.length < totalItems,
    results: items.flatMap(toResult),
  };
}

/**
 * Procura um livro pelo título e autor e prefere a primeira edição com capa do Google.
 * Sem nenhuma, fica com a capa padrão, sem recorrer à Open Library.
 */
export async function findGoogleBook(
  title: string,
  author: string,
  key: string,
): Promise<SearchResult | null> {
  const url = new URL('https://www.googleapis.com/books/v1/volumes');
  url.searchParams.set('q', toTerms({ text: '', title, author, isbn: '', lang: '', page: 1 }));
  url.searchParams.set('maxResults', '10');
  url.searchParams.set('printType', 'books');
  url.searchParams.set('country', 'BR');
  url.searchParams.set('langRestrict', 'pt');
  url.searchParams.set('key', key);
  const { items = [] } = await fetchJson<VolumeSearch>(url);
  // O Google às vezes devolve outro livro do mesmo autor: só vale o que tem o título procurado.
  const books = items.flatMap(toResult).filter((book) => fold(book.title).includes(fold(title)));
  const withCover = books.find((book) => book.coverUrl?.startsWith('https://books.google'));
  return withCover ?? (books[0] ? { ...books[0], coverUrl: null } : null);
}

function toTerms({ text, title, author, isbn }: BookQuery): string {
  const quoted = (value: string) => `"${value.replaceAll('"', ' ')}"`;
  return [
    text,
    title && `intitle:${quoted(title)}`,
    author && `inauthor:${quoted(author)}`,
    isbn && `isbn:${isbn}`,
  ]
    .filter(Boolean)
    .join(' ');
}

function toResult({ id, volumeInfo: info }: Volume): SearchResult[] {
  if (!info?.title) return [];
  return [
    {
      type: 'book',
      source: 'google_books',
      externalId: id,
      title: info.subtitle ? `${info.title}: ${info.subtitle}` : info.title,
      originalTitle: null,
      creators: info.authors ?? [],
      year: yearOf(info.publishedDate),
      coverUrl: coverOf(info),
      genres: bookGenres(info.categories),
    },
  ];
}

/** Sem capa no Google, tenta a da Open Library. Se ela também não existir, a tela mostra a padrão. */
function coverOf(info: NonNullable<Volume['volumeInfo']>): string | null {
  const thumbnail = info.imageLinks?.thumbnail;
  // `edge=curl` desenha uma página dobrada sobre a capa.
  if (thumbnail) return thumbnail.replace(/^http:/, 'https:').replace('&edge=curl', '');
  const isbn = info.industryIdentifiers?.find(({ type }) => type.startsWith('ISBN'))?.identifier;
  return isbn ? `https://covers.openlibrary.org/b/isbn/${isbn}-M.jpg?default=false` : null;
}

/** Sem acentos, sem pontuação e em minúsculas, para comparar títulos. */
function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[^a-zA-Z0-9 ]/g, '')
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .trim();
}

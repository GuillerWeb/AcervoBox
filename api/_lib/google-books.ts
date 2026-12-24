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
    language?: string;
    title?: string;
    subtitle?: string;
    authors?: string[];
    publishedDate?: string;
    categories?: string[];
    imageLinks?: { thumbnail?: string };
    industryIdentifiers?: { type: string; identifier: string }[];
  };
}

export interface BookSearch {
  title: string;
  author: string;
  /** Palavras soltas, como a editora, para o Google trazer a edição brasileira. */
  text: string;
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
 * Procura um livro pelo título e autor. Fica com a edição de título mais próximo e, entre as
 * iguais nisso, com a primeira que tem capa do Google. Sem nenhuma, usa a capa padrão, sem
 * recorrer à Open Library.
 */
export async function findGoogleBook(
  { title, author, text = '' }: Omit<BookSearch, 'text'> & Partial<BookSearch>,
  key: string,
): Promise<SearchResult | null> {
  const url = new URL('https://www.googleapis.com/books/v1/volumes');
  url.searchParams.set('q', toTerms({ text, title, author, isbn: '' }));
  url.searchParams.set('maxResults', String(PAGE_SIZE));
  url.searchParams.set('printType', 'books');
  url.searchParams.set('country', 'BR');
  url.searchParams.set('langRestrict', 'pt');
  url.searchParams.set('key', key);
  const { items = [] } = await fetchJson<VolumeSearch>(url);
  // O `langRestrict` não basta: o Google ainda devolve edições estrangeiras e guias de estudo.
  const inPortuguese = items.filter(
    ({ volumeInfo }) => volumeInfo?.language?.startsWith('pt') ?? true,
  );
  // Ele também devolve outros livros do autor: só vale o que tem o título procurado.
  const books = inPortuguese.flatMap(toResult).map((book) => ({
    ...book,
    coverUrl: book.coverUrl?.startsWith('https://books.google') ? book.coverUrl : null,
  }));
  for (const matches of TITLE_MATCHES) {
    const group = books.filter((book) => matches(book.title, fold(title)));
    if (group.length) return group.find((book) => book.coverUrl) ?? group[0];
  }
  return null;
}

/** Do melhor para o pior: título igual, igual com subtítulo ("Duna: edição especial") e contido. */
const TITLE_MATCHES: ((found: string, wanted: string) => boolean)[] = [
  (found, wanted) => fold(found) === wanted,
  (found, wanted) => fold(found.split(/[:([]| [-–—] /)[0]) === wanted,
  (found, wanted) => fold(found).includes(wanted),
];

function toTerms({ text, title, author, isbn }: Omit<BookQuery, 'lang' | 'page'>): string {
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

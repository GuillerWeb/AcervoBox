import type { SearchPage, SearchResult } from '../../src/app/shared/models/search-result.js';
import type { BookQuery } from './google-books.js';
import { fetchJson } from './http.js';

const PAGE_SIZE = 20;

/** A Open Library usa códigos de idioma com três letras. */
const LANGUAGES: Record<string, string> = {
  pt: 'por',
  en: 'eng',
  es: 'spa',
  fr: 'fre',
  it: 'ita',
  de: 'ger',
  ja: 'jpn',
};

interface Work {
  key: string;
  title?: string;
  author_name?: string[];
  first_publish_year?: number;
  cover_i?: number;
  /** A edição que mais combina com a busca e com o idioma pedido. */
  editions?: { docs?: { title?: string; cover_i?: number }[] };
}

interface WorkSearch {
  numFound: number;
  docs: Work[];
}

export async function searchOpenLibrary(query: BookQuery): Promise<SearchPage> {
  const start = (query.page - 1) * PAGE_SIZE;
  const lang = query.lang.slice(0, 2);
  const url = new URL('https://openlibrary.org/search.json');
  url.searchParams.set('q', toTerms(query, LANGUAGES[lang]));
  url.searchParams.set('lang', lang || 'pt');
  url.searchParams.set('limit', String(PAGE_SIZE));
  url.searchParams.set('offset', String(start));
  url.searchParams.set(
    'fields',
    'key,title,author_name,first_publish_year,cover_i,editions,editions.title,editions.cover_i',
  );

  const { docs, numFound } = await fetchJson<WorkSearch>(url, { 'user-agent': 'AcervoBox/1.0' });
  return {
    source: 'open_library',
    page: query.page,
    hasMore: docs.length > 0 && start + docs.length < numFound,
    results: docs.flatMap(toResult),
  };
}

function toTerms({ text, title, author, isbn }: BookQuery, language?: string): string {
  return [
    plain(text),
    plain(title) && `title:(${plain(title)})`,
    plain(author) && `author:(${plain(author)})`,
    isbn && `isbn:${isbn}`,
    language && `language:${language}`,
  ]
    .filter(Boolean)
    .join(' ');
}

/** Tira os sinais que a Open Library lê como comandos de busca. */
function plain(value: string): string {
  return value
    .replace(/[^\p{L}\p{M}\p{N}\s'.-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function toResult(work: Work): SearchResult[] {
  const edition = work.editions?.docs?.[0];
  const title = (edition?.title ?? work.title)?.trim();
  if (!title) return [];
  const cover = edition?.cover_i ?? work.cover_i;
  return [
    {
      type: 'book',
      source: 'open_library',
      externalId: work.key.replace('/works/', ''),
      title,
      originalTitle: work.title && work.title !== title ? work.title : null,
      creators: work.author_name ?? [],
      year: work.first_publish_year ?? null,
      coverUrl: cover && cover > 0 ? `https://covers.openlibrary.org/b/id/${cover}-M.jpg` : null,
      // Os assuntos são preenchidos livremente pelos usuários e não servem como gênero.
      genres: [],
    },
  ];
}

import type { SearchPage, SearchResult } from '../../src/app/shared/models/search-result.js';
import type { BookGenreId } from '../../src/app/shared/models/book-genres.js';
import type { BookQuery } from './google-books.js';
import { MAX_PAGE, fetchJson } from './http.js';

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

/**
 * Assunto de cada gênero. Os mais curtos, como "horror", juntam muito livro de outro gênero:
 * estes foram comparados um a um (DEC-043).
 */
const SUBJECTS: Record<BookGenreId, string> = {
  romance: 'subject_key:romance',
  fantasia: 'subject:"fantasy fiction"',
  terror: 'subject:"horror tales"',
  'ficcao-cientifica': 'subject:"fiction, science fiction, general"',
  policial: 'subject:"fiction, mystery & detective, general"',
  biografia: 'subject:autobiography',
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
  const lang = query.lang.slice(0, 2);
  return search({ q: toTerms(query, LANGUAGES[lang]), lang: lang || 'pt' }, query.page);
}

/** Livros de um gênero com edição em português, dos mais procurados para os menos. */
export async function searchBookGenre(genre: BookGenreId, page: number): Promise<SearchPage> {
  const q = `${SUBJECTS[genre]} language:${LANGUAGES['pt']}`;
  const found = await search({ q, lang: 'pt', sort: 'readinglog' }, page);
  return { ...found, hasMore: found.hasMore && page < MAX_PAGE };
}

/** A faixa de um gênero: os primeiros que têm capa. */
export async function featuredBookGenre(genre: BookGenreId, limit: number): Promise<SearchPage> {
  const { results, ...found } = await searchBookGenre(genre, 1);
  const covered = results.filter((book) => book.coverUrl).slice(0, limit);
  return { ...found, hasMore: false, results: covered };
}

async function search(params: Record<string, string>, page: number): Promise<SearchPage> {
  const start = (page - 1) * PAGE_SIZE;
  const url = new URL('https://openlibrary.org/search.json');
  for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);
  url.searchParams.set('limit', String(PAGE_SIZE));
  url.searchParams.set('offset', String(start));
  url.searchParams.set(
    'fields',
    'key,title,author_name,first_publish_year,cover_i,editions,editions.title,editions.cover_i',
  );

  const { docs, numFound } = await fetchJson<WorkSearch>(url, { 'user-agent': 'AcervoBox/1.0' });
  return {
    source: 'open_library',
    page,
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

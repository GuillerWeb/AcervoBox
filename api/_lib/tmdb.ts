import type { SearchPage, SearchResult } from '../../src/app/shared/models/search-result.js';
import { ApiError, MAX_PAGE, fetchJson, yearOf } from './http.js';

const PAGE_SIZE = 20;
/** Páginas do TMDB lidas ao juntar texto e gênero. */
const GENRE_SCAN_PAGES = 5;
/** Votos que um filme precisa ter para entrar na lista de um gênero. */
const MIN_VOTES = 200;
const MIN_VOTES_IN_YEAR = 20;

interface TmdbMovie {
  id: number;
  title: string;
  original_title?: string;
  release_date?: string;
  poster_path?: string | null;
  genre_ids?: number[];
}

interface TmdbDetails extends TmdbMovie {
  genres?: { name: string }[];
  credits?: { crew?: { job: string; name: string }[] };
}

interface TmdbSearch {
  page: number;
  total_pages: number;
  results: TmdbMovie[];
}

export interface FilmQuery {
  /** Texto ou gênero: pelo menos um dos dois vem preenchido. */
  text: string;
  genre: string;
  year: string;
  lang: string;
  page: number;
}

export async function searchFilms(query: FilmQuery): Promise<SearchPage> {
  if (query.text && query.genre) return searchTextInGenre(query);
  const search = await (query.text ? searchText(query, query.page) : discoverGenre(query));
  return {
    source: 'tmdb',
    page: query.page,
    hasMore: query.page < Math.min(search.total_pages, MAX_PAGE),
    results: await withDetails(search.results, query.lang),
  };
}

/** Uma faixa da tela de busca: os populares de um gênero ou, sem gênero, os da semana. */
export async function featuredFilms(genre: string, limit: number): Promise<SearchPage> {
  const lang = 'pt-BR';
  const list = await (genre
    ? discoverGenre({ genre, year: '', lang, page: 1 })
    : tmdb<TmdbSearch>('trending/movie/week', { language: lang }));
  const results = await withDetails(list.results.slice(0, limit), lang);
  return { source: 'tmdb', page: 1, hasMore: false, results };
}

function searchText({ text, year, lang }: FilmQuery, page: number): Promise<TmdbSearch> {
  return tmdb<TmdbSearch>('search/movie', {
    query: text,
    primary_release_year: year,
    language: lang,
    page: String(page),
    include_adult: 'false',
  });
}

function discoverGenre({ genre, year, lang, page }: Omit<FilmQuery, 'text'>): Promise<TmdbSearch> {
  return tmdb<TmdbSearch>('discover/movie', {
    with_genres: genre,
    primary_release_year: year,
    sort_by: 'popularity.desc',
    'vote_count.gte': String(year ? MIN_VOTES_IN_YEAR : MIN_VOTES),
    language: lang,
    page: String(page),
    include_adult: 'false',
  });
}

/**
 * A busca por texto do TMDB não filtra por gênero. O filtro roda aqui, sobre as primeiras
 * páginas juntas: filtrar uma por uma deixaria páginas vazias no meio.
 */
async function searchTextInGenre(query: FilmQuery): Promise<SearchPage> {
  const first = await searchText(query, 1);
  const others = Math.max(Math.min(first.total_pages, GENRE_SCAN_PAGES) - 1, 0);
  const rest = await Promise.all(
    Array.from({ length: others }, (_, index) => searchText(query, index + 2)),
  );
  // O TMDB às vezes repete um filme em páginas vizinhas.
  const found = new Map(
    [first, ...rest]
      .flatMap((search) => search.results)
      .filter((movie) => movie.genre_ids?.includes(Number(query.genre)))
      .map((movie) => [movie.id, movie]),
  );
  const end = query.page * PAGE_SIZE;
  const movies = [...found.values()].slice(end - PAGE_SIZE, end);
  return {
    source: 'tmdb',
    page: query.page,
    hasMore: end < found.size,
    results: await withDetails(movies, query.lang),
  };
}

/**
 * A busca não traz diretor nem gêneros. Se os detalhes de um filme falharem,
 * ele aparece sem essas informações.
 */
function withDetails(movies: TmdbMovie[], lang: string): Promise<SearchResult[]> {
  return Promise.all(
    movies.map((movie) =>
      tmdb<TmdbDetails>(`movie/${movie.id}`, { language: lang, append_to_response: 'credits' })
        .catch((): TmdbDetails => movie)
        .then(toResult),
    ),
  );
}

function toResult(movie: TmdbDetails): SearchResult {
  const directors = (movie.credits?.crew ?? [])
    .filter((person) => person.job === 'Director')
    .map((person) => person.name);
  return {
    type: 'film',
    source: 'tmdb',
    externalId: String(movie.id),
    title: movie.title,
    originalTitle:
      movie.original_title && movie.original_title !== movie.title ? movie.original_title : null,
    creators: [...new Set(directors)],
    year: yearOf(movie.release_date),
    coverUrl: movie.poster_path ? `https://image.tmdb.org/t/p/w342${movie.poster_path}` : null,
    genres: (movie.genres ?? []).map((genre) => genre.name),
  };
}

function tmdb<T>(path: string, params: Record<string, string>): Promise<T> {
  const token = process.env['TMDB_API_TOKEN'];
  if (!token) throw new ApiError(503, 'missing-key');
  const url = new URL(`https://api.themoviedb.org/3/${path}`);
  for (const [name, value] of Object.entries(params)) if (value) url.searchParams.set(name, value);
  return fetchJson<T>(url, { authorization: `Bearer ${token}`, accept: 'application/json' });
}

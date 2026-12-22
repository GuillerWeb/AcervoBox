import type { SearchPage, SearchResult } from '../../src/app/shared/models/search-result.js';
import { ApiError, fetchJson, yearOf } from './http.js';

interface TmdbMovie {
  id: number;
  title: string;
  original_title?: string;
  release_date?: string;
  poster_path?: string | null;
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
  text: string;
  year: string;
  lang: string;
  page: number;
}

export async function searchFilms(query: FilmQuery): Promise<SearchPage> {
  const search = await tmdb<TmdbSearch>('search/movie', {
    query: query.text,
    primary_release_year: query.year,
    language: query.lang,
    page: String(query.page),
    include_adult: 'false',
  });
  const results = await withDetails(search.results, query.lang);
  return { source: 'tmdb', page: query.page, hasMore: query.page < search.total_pages, results };
}

/** Os filmes mais vistos da semana, para a tela de busca antes da pessoa buscar. */
export async function trendingFilms(limit: number): Promise<SearchPage> {
  const lang = 'pt-BR';
  const trending = await tmdb<TmdbSearch>('trending/movie/week', { language: lang });
  const results = await withDetails(trending.results.slice(0, limit), lang);
  return { source: 'tmdb', page: 1, hasMore: false, results };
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

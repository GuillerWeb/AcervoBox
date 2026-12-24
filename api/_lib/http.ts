import { bookGenre, type BookGenreId } from '../../src/app/shared/models/book-genres.js';
import { filmGenre } from '../../src/app/shared/models/film-genres.js';
import type { SearchErrorCode, SearchPage } from '../../src/app/shared/models/search-result.js';

const DAY = 86_400;
const MAX_TEXT = 100;
/** Última página que `readPage` aceita. */
export const MAX_PAGE = 50;

export class ApiError extends Error {
  readonly status: number;
  readonly code: SearchErrorCode;

  constructor(status: number, code: SearchErrorCode) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

export interface RouteResult {
  body: SearchPage;
  /** Segundos que a Vercel guarda a resposta. Padrão: um dia. */
  maxAge?: number;
}

/** Transforma a busca em uma rota: responde JSON e converte erros em status. */
export function route(search: (params: URLSearchParams) => Promise<RouteResult>) {
  return async (request: Request): Promise<Response> => {
    try {
      const { searchParams } = new URL(request.url, 'http://localhost');
      const { body, maxAge = DAY } = await search(searchParams);
      return Response.json(body, {
        headers: { 'cache-control': `s-maxage=${maxAge}, stale-while-revalidate` },
      });
    } catch (error) {
      if (!(error instanceof ApiError)) console.error(error);
      const { status, code } =
        error instanceof ApiError ? error : new ApiError(500, 'upstream' as const);
      return Response.json({ error: code }, { status, headers: { 'cache-control': 'no-store' } });
    }
  };
}

/** Consulta uma API externa. O registro do erro não leva a URL, que pode conter a chave. */
export async function fetchJson<T>(url: URL, headers: Record<string, string> = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, { headers, signal: AbortSignal.timeout(8000) });
  } catch {
    console.error(`${url.host} não respondeu`);
    throw new ApiError(502, 'upstream');
  }
  if (!response.ok) {
    console.error(`${url.host} respondeu ${response.status}`);
    throw new ApiError(502, response.status === 401 ? 'missing-key' : 'upstream');
  }
  return (await response.json()) as T;
}

export function readText(params: URLSearchParams, name: string): string {
  const value = (params.get(name) ?? '').replace(/\s+/g, ' ').trim();
  if (value.length > MAX_TEXT) throw new ApiError(400, 'too-long');
  return value;
}

export function readPage(params: URLSearchParams): number {
  const page = Number(params.get('page') || 1);
  if (!Number.isInteger(page) || page < 1 || page > MAX_PAGE) {
    throw new ApiError(400, 'invalid-param');
  }
  return page;
}

/** Idioma no formato `pt` ou `pt-BR`; vazio quando não informado. */
export function readLanguage(params: URLSearchParams): string {
  const lang = params.get('lang') ?? '';
  if (lang && !/^[a-z]{2}(-[A-Z]{2})?$/.test(lang)) throw new ApiError(400, 'invalid-param');
  return lang;
}

export function readYear(params: URLSearchParams): string {
  const year = params.get('year') ?? '';
  if (year && !/^(18[7-9]\d|19\d\d|20\d\d)$/.test(year)) throw new ApiError(400, 'invalid-year');
  return year;
}

/** Código de um gênero de filme; vazio quando não informado. */
export function readFilmGenre(params: URLSearchParams): string {
  const genre = params.get('genre') ?? '';
  if (genre && !filmGenre(genre)) throw new ApiError(400, 'invalid-param');
  return genre;
}

/** Código de um gênero de livro; `null` quando não informado. */
export function readBookGenre(params: URLSearchParams): BookGenreId | null {
  const id = params.get('genre');
  if (!id) return null;
  const genre = bookGenre(id);
  if (!genre) throw new ApiError(400, 'invalid-param');
  return genre.id;
}

/** Ano no começo de uma data como `1999-03-31` ou `1999`. */
export function yearOf(date: string | undefined): number | null {
  const match = /^\d{4}/.exec(date ?? '');
  return match ? Number(match[0]) : null;
}

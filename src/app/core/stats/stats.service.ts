import { Injectable, inject } from '@angular/core';
import { SUPABASE } from '../supabase/supabase';

/** Notas possíveis, da maior para a menor: 5; 4,5; … 0. */
export const RATING_STEPS = Array.from({ length: 11 }, (_, index) => (10 - index) / 2);

/** Quantos anos o gráfico mostra, contando do último com item terminado. */
export const MAX_YEARS = 8;

export interface YearCount {
  year: number;
  books: number;
  films: number;
}

export interface UserStats {
  books: number;
  films: number;
  /** Médias de 0 a 5. `null` quando nada tem nota. */
  average: number | null;
  averageBooks: number | null;
  averageFilms: number | null;
  /** Anos seguidos, do mais antigo ao mais recente, incluindo os anos sem nada. */
  perYear: YearCount[];
  /** Uma linha para cada nota de `RATING_STEPS`, mesmo as que ninguém deu. */
  ratings: { rating: number; total: number }[];
}

interface StatsRow {
  total_books: number | null;
  total_films: number | null;
  avg_rating: number | null;
  avg_rating_books: number | null;
  avg_rating_films: number | null;
}

interface YearRow {
  year: number | null;
  type: string | null;
  total: number | null;
}

interface RatingRow {
  rating: number | null;
  total: number | null;
}

/** Lê as views de estatísticas. O RLS deixa ver só as do dono e as dos amigos. */
@Injectable({ providedIn: 'root' })
export class StatsService {
  private readonly supabase = inject(SUPABASE);

  async of(userId: string): Promise<UserStats> {
    const [stats, years, ratings] = await Promise.all([
      this.supabase
        .from('user_stats')
        .select('total_books, total_films, avg_rating, avg_rating_books, avg_rating_films')
        .eq('user_id', userId)
        .maybeSingle(),
      this.supabase.from('user_items_per_year').select('year, type, total').eq('user_id', userId),
      this.supabase.from('user_rating_distribution').select('rating, total').eq('user_id', userId),
    ]);
    const error = stats.error ?? years.error ?? ratings.error;
    if (error) throw error;
    return buildStats(stats.data, years.data ?? [], ratings.data ?? []);
  }
}

/** Junta as três views num formato pronto para a tela. */
export function buildStats(
  stats: StatsRow | null,
  years: YearRow[],
  ratings: RatingRow[],
): UserStats {
  return {
    books: stats?.total_books ?? 0,
    films: stats?.total_films ?? 0,
    average: toNumber(stats?.avg_rating),
    averageBooks: toNumber(stats?.avg_rating_books),
    averageFilms: toNumber(stats?.avg_rating_films),
    perYear: countPerYear(years),
    ratings: RATING_STEPS.map((rating) => ({
      rating,
      total: ratings
        .filter((row) => toNumber(row.rating) === rating)
        .reduce((sum, row) => sum + (row.total ?? 0), 0),
    })),
  };
}

function countPerYear(rows: YearRow[]): YearCount[] {
  const known = rows.filter((row): row is YearRow & { year: number } => row.year !== null);
  if (!known.length) return [];
  const last = Math.max(...known.map((row) => row.year));
  const first = Math.max(Math.min(...known.map((row) => row.year)), last - MAX_YEARS + 1);
  const total = (year: number, type: string) =>
    known
      .filter((row) => row.year === year && row.type === type)
      .reduce((sum, row) => sum + (row.total ?? 0), 0);
  return Array.from({ length: last - first + 1 }, (_, index) => {
    const year = first + index;
    return { year, books: total(year, 'book'), films: total(year, 'film') };
  });
}

/** O PostgREST pode mandar `numeric` como texto. */
function toNumber(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

import { TestBed } from '@angular/core/testing';
import { provideFakeSupabase } from '../../../testing/supabase';
import { MAX_YEARS, StatsService, buildStats } from './stats.service';

describe('buildStats', () => {
  it('junta as views, preenche os anos sem nada e todas as notas', () => {
    const stats = buildStats(
      {
        total_books: 3,
        total_films: 2,
        avg_rating: 4.17,
        avg_rating_books: 4.5,
        avg_rating_films: null,
      },
      [
        { year: 2023, type: 'book', total: 1 },
        { year: 2025, type: 'book', total: 2 },
        { year: 2025, type: 'film', total: 1 },
      ],
      [
        { rating: 5, total: 2 },
        { rating: 3.5, total: 1 },
      ],
    );

    expect(stats).toMatchObject({ books: 3, films: 2, average: 4.17, averageFilms: null });
    expect(stats.perYear).toEqual([
      { year: 2023, books: 1, films: 0 },
      { year: 2024, books: 0, films: 0 },
      { year: 2025, books: 2, films: 1 },
    ]);
    expect(stats.ratings).toHaveLength(11);
    expect(stats.ratings[0]).toEqual({ rating: 5, total: 2 });
    expect(stats.ratings.find((row) => row.rating === 3.5)?.total).toBe(1);
    expect(stats.ratings.at(-1)).toEqual({ rating: 0, total: 0 });
  });

  it('sem nada no acervo, zera tudo', () => {
    const stats = buildStats(null, [], []);
    expect(stats).toMatchObject({ books: 0, films: 0, average: null, perYear: [] });
    expect(stats.ratings.every((row) => row.total === 0)).toBe(true);
  });

  it('mostra só os últimos anos e aceita número vindo como texto', () => {
    const rows = [1990, 2026].map((year) => ({ year, type: 'film', total: 1 }));
    const stats = buildStats(null, rows, [{ rating: '4.5' as unknown as number, total: 3 }]);
    expect(stats.perYear).toHaveLength(MAX_YEARS);
    expect(stats.perYear[0].year).toBe(2026 - MAX_YEARS + 1);
    expect(stats.ratings.find((row) => row.rating === 4.5)?.total).toBe(3);
  });
});

describe('StatsService', () => {
  it('consulta as três views só da pessoa pedida', async () => {
    const fake = provideFakeSupabase({
      user_stats: { body: { total_books: 1, total_films: 0, avg_rating: 5 } },
      user_items_per_year: { body: [{ year: 2026, type: 'book', total: 1 }] },
      user_rating_distribution: { body: [{ rating: 5, total: 1 }] },
    });
    TestBed.configureTestingModule({ providers: [fake.provider] });

    const stats = await TestBed.inject(StatsService).of('id-bia');

    expect(stats).toMatchObject({ books: 1, average: 5, perYear: [{ year: 2026, books: 1 }] });
    expect(fake.requests).toHaveLength(3);
    expect(fake.requests.every((r) => r.search.get('user_id') === 'eq.id-bia')).toBe(true);
  });

  it('avisa quando uma das views falha', async () => {
    const fake = provideFakeSupabase({
      user_stats: { body: null },
      user_items_per_year: { status: 500, body: { message: 'falhou' } },
      user_rating_distribution: { body: [] },
    });
    TestBed.configureTestingModule({ providers: [fake.provider] });
    await expect(TestBed.inject(StatsService).of('id-ana')).rejects.toBeTruthy();
  });
});

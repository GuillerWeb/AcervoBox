import { filterEntries, finishedYears, groupByYear, sortEntries } from './collection-view';
import { SAMPLE_ENTRIES } from '../../../testing/entries';

describe('visão do acervo', () => {
  it('filtra por tipo', () => {
    const films = filterEntries(SAMPLE_ENTRIES, { type: 'film' });
    expect(films.length).toBeGreaterThan(0);
    expect(films.every((entry) => entry.type === 'film')).toBe(true);
  });

  it('ordena por nota sem alterar a lista original, com sem nota no fim', () => {
    const first = SAMPLE_ENTRIES[0];
    const sorted = sortEntries(SAMPLE_ENTRIES, 'rating');
    expect(sorted[0].rating).toBe(5);
    expect(sorted.at(-1)?.rating).toBeNull();
    expect(SAMPLE_ENTRIES[0]).toBe(first);
  });

  it('agrupa por ano de término, do mais recente para o mais antigo', () => {
    const groups = groupByYear(SAMPLE_ENTRIES);
    expect(groups.map((group) => group.label)).toEqual(['Sem data', '2026', '2025', '2024']);
    expect(groups.flatMap((group) => group.entries)).toHaveLength(SAMPLE_ENTRIES.length);
  });

  it('combina situação, nota mínima e ano de término', () => {
    const rated = filterEntries(SAMPLE_ENTRIES, { minRating: 4.5 });
    expect(rated.length).toBeGreaterThan(0);
    expect(rated.every((entry) => (entry.rating ?? 0) >= 4.5)).toBe(true);

    const in2026 = filterEntries(SAMPLE_ENTRIES, { year: '2026', status: 'concluido' });
    expect(in2026.every((entry) => entry.finishedOn?.startsWith('2026'))).toBe(true);

    const undated = filterEntries(SAMPLE_ENTRIES, { year: 'none' });
    expect(undated.map((entry) => entry.title)).toEqual(['O Espelho', 'Cem Anos de Solidão']);
    expect(filterEntries(SAMPLE_ENTRIES, { status: 'none' })).toEqual([]);
  });

  it('lista os anos de término do mais recente ao mais antigo', () => {
    expect(finishedYears(SAMPLE_ENTRIES)).toEqual(['2026', '2025', '2024']);
  });
});

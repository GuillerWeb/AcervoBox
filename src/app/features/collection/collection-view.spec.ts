import { filterEntries, groupByYear, sortEntries } from './collection-view';
import { SAMPLE_ENTRIES } from './sample-entries';

describe('visão do acervo', () => {
  it('filtra por tipo', () => {
    const films = filterEntries(SAMPLE_ENTRIES, 'film');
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
});

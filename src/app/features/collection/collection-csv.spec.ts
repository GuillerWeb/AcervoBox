import { CollectionEntry } from '../../shared/models/collection-entry';
import { SAMPLE_ENTRIES } from '../../../testing/entries';
import { CSV_HEADERS, collectionCsv, csvFileName } from './collection-csv';

const lines = (csv: string) => csv.replace('\uFEFF', '').split('\r\n');

describe('collectionCsv', () => {
  it('tem as colunas combinadas e uma linha por item', () => {
    const csv = collectionCsv(SAMPLE_ENTRIES);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(lines(csv)[0]).toBe(CSV_HEADERS.join(';'));
    expect(lines(csv)).toHaveLength(SAMPLE_ENTRIES.length + 2); // cabeçalho e linha vazia do fim
  });

  it('escreve cada campo em português, com vírgula na nota e data dia/mês/ano', () => {
    const entry: CollectionEntry = {
      ...SAMPLE_ENTRIES[0],
      type: 'film',
      title: 'Bacurau',
      creators: ['Kleber Mendonça Filho', 'Juliano Dornelles'],
      year: 2019,
      status: 'concluido',
      finishedOn: '2026-01-05',
      rating: 4.5,
      opinion: 'Vi duas vezes; a segunda foi melhor.',
      addedAt: '2026-01-06T15:00:00Z',
    };
    expect(lines(collectionCsv([entry]))[1]).toBe(
      'Filme;Bacurau;Kleber Mendonça Filho, Juliano Dornelles;2019;Visto;05/01/2026;4,5;' +
        '"Vi duas vezes; a segunda foi melhor.";06/01/2026',
    );
  });

  it('deixa vazio o que não foi preenchido e segue a ordem da ficha', () => {
    const empty: CollectionEntry = {
      ...SAMPLE_ENTRIES[0],
      number: 2,
      title: 'Segundo',
      creators: [],
      year: null,
      status: null,
      finishedOn: null,
      rating: null,
      opinion: null,
    };
    const first = { ...SAMPLE_ENTRIES[0], number: 1, title: 'Primeiro' };
    const [, a, b] = lines(collectionCsv([empty, first]));
    expect(a.split(';')[1]).toBe('Primeiro');
    expect(b.split(';').slice(0, 8)).toEqual(['Livro', 'Segundo', '', '', '', '', '', '']);
  });
});

describe('csvFileName', () => {
  it('usa o nome de usuário e a data de hoje', () => {
    expect(csvFileName('ana', new Date(2026, 11, 2))).toBe('acervobox-ana-2026-12-02.csv');
  });
});

import { bindingFor } from './binding';
import { countLabel, describeGenres, describeItem, formatRating } from './format';

describe('formatação', () => {
  it('mostra a nota com vírgula e uma casa', () => {
    expect(formatRating(4.5)).toBe('4,5');
    expect(formatRating(0)).toBe('0,0');
  });

  it('descreve o item em uma frase, mesmo com dados faltando', () => {
    expect(describeItem({ type: 'film', creators: ['Orson Welles'], year: 1941 })).toBe(
      'Filme de Orson Welles, 1941',
    );
    expect(describeItem({ type: 'book', creators: [], year: null })).toBe('Livro');
  });

  it('junta até três gêneros numa frase', () => {
    expect(describeGenres([])).toBe('');
    expect(describeGenres(['Ficção'])).toBe('Ficção');
    expect(describeGenres(['Ficção científica', 'Ação', 'Aventura', 'Drama'])).toBe(
      'Ficção científica, ação e aventura',
    );
    expect(describeGenres(['Drama', 'Drama', 'História'])).toBe('Drama e história');
  });

  it('usa singular e plural', () => {
    expect(countLabel(1, 'livro', 'livros')).toBe('1 livro');
    expect(countLabel(0, 'livro', 'livros')).toBe('0 livros');
  });

  it('dá sempre a mesma encadernação ao mesmo título', () => {
    const item = { type: 'book', title: 'Dom Casmurro' } as const;
    expect(bindingFor(item)).toEqual(bindingFor(item));
    expect(bindingFor({ type: 'film', title: 'Ran' }).className).toContain('binding-reel');
  });
});

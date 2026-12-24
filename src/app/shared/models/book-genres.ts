/** Gêneros de livro com faixa na busca, usados pela tela e por /api (DEC-043). */
export interface BookGenre {
  /** Código na URL. O assunto de cada um na Open Library fica em `api/_lib/open-library.ts`. */
  id: BookGenreId;
  name: string;
  /** Como a lista de livros do gênero se chama: "Livros de terror", "Biografias". */
  heading: string;
}

export type BookGenreId =
  'romance' | 'fantasia' | 'terror' | 'ficcao-cientifica' | 'policial' | 'biografia';

/** Na ordem em que as faixas aparecem. */
export const BOOK_GENRES: readonly BookGenre[] = [
  { id: 'romance', name: 'Romance', heading: 'Livros de romance' },
  { id: 'fantasia', name: 'Fantasia', heading: 'Livros de fantasia' },
  { id: 'terror', name: 'Terror', heading: 'Livros de terror' },
  { id: 'ficcao-cientifica', name: 'Ficção científica', heading: 'Livros de ficção científica' },
  { id: 'policial', name: 'Policial', heading: 'Livros policiais' },
  { id: 'biografia', name: 'Biografia', heading: 'Biografias' },
];

export function bookGenre(id: string): BookGenre | undefined {
  return BOOK_GENRES.find((genre) => genre.id === id);
}

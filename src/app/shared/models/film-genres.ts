/** Gêneros de filme do TMDB, usados pela tela e por /api (DEC-042). */
export interface FilmGenre {
  /** Código no TMDB. */
  id: string;
  name: string;
  /** Como a lista de filmes do gênero se chama: "Filmes de terror", "Animações". */
  heading: string;
}

export const FILM_GENRES: readonly FilmGenre[] = [
  { id: '28', name: 'Ação', heading: 'Filmes de ação' },
  { id: '16', name: 'Animação', heading: 'Animações' },
  { id: '12', name: 'Aventura', heading: 'Filmes de aventura' },
  { id: '10770', name: 'Cinema TV', heading: 'Filmes para TV' },
  { id: '35', name: 'Comédia', heading: 'Comédias' },
  { id: '80', name: 'Crime', heading: 'Filmes de crime' },
  { id: '99', name: 'Documentário', heading: 'Documentários' },
  { id: '18', name: 'Drama', heading: 'Dramas' },
  { id: '10751', name: 'Família', heading: 'Filmes para a família' },
  { id: '14', name: 'Fantasia', heading: 'Filmes de fantasia' },
  { id: '37', name: 'Faroeste', heading: 'Faroestes' },
  { id: '878', name: 'Ficção científica', heading: 'Filmes de ficção científica' },
  { id: '10752', name: 'Guerra', heading: 'Filmes de guerra' },
  { id: '36', name: 'História', heading: 'Filmes históricos' },
  { id: '9648', name: 'Mistério', heading: 'Filmes de mistério' },
  { id: '10402', name: 'Música', heading: 'Filmes sobre música' },
  { id: '10749', name: 'Romance', heading: 'Filmes de romance' },
  { id: '27', name: 'Terror', heading: 'Filmes de terror' },
  { id: '53', name: 'Thriller', heading: 'Thrillers' },
];

export function filmGenre(id: string): FilmGenre | undefined {
  return FILM_GENRES.find((genre) => genre.id === id);
}

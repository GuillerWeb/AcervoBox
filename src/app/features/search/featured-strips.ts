import { FeaturedPath } from '../../core/api/search-api.service';
import { ItemType } from '../../shared/models/collection-entry';
import { BOOK_GENRES, BookGenre } from '../../shared/models/book-genres';
import { FilmGenre, filmGenre } from '../../shared/models/film-genres';

export interface Strip {
  /** `id` do título da faixa na página. */
  id: string;
  title: string;
  path: FeaturedPath;
  /** Quantos itens a lista tem, para reservar a altura antes de carregar. */
  size: number;
  /** Gênero que o "Ver mais" abre na busca. */
  genre?: FilmGenre | BookGenre;
  /** Funciona sem chave de API. */
  keyless?: boolean;
}

/** Ação, comédia, drama, terror, ficção científica e animação, na ordem da tela. */
const filmGenreStrips = ['28', '35', '18', '27', '878', '16']
  .flatMap((id) => filmGenre(id) ?? [])
  .map((genre): Strip => ({
    id: `faixa-genero-${genre.id}`,
    title: genre.name,
    path: `films?genre=${genre.id}`,
    size: 14,
    genre,
  }));

const bookGenreStrips = BOOK_GENRES.map((genre): Strip => ({
  id: `faixa-genero-${genre.id}`,
  title: genre.name,
  path: `books?genre=${genre.id}`,
  size: 14,
  genre,
  keyless: true,
}));

/** Faixas de cada aba da busca, na ordem em que aparecem (DEC-028 e DEC-041 a DEC-043). */
export const STRIPS: Record<ItemType, Strip[]> = {
  book: [
    {
      id: 'faixa-brasil',
      title: 'Clássicos da literatura brasileira',
      path: 'books?lista=brasil',
      size: 14,
    },
    { id: 'faixa-mundo', title: 'Clássicos do mundo', path: 'books?lista=mundo', size: 15 },
    {
      id: 'faixa-fantasia',
      title: 'Fantasia e ficção científica',
      path: 'books?lista=fantasia',
      size: 15,
    },
    { id: 'faixa-cinema', title: 'Livros que viraram filme', path: 'books?lista=cinema', size: 15 },
    ...bookGenreStrips,
  ],
  film: [
    { id: 'faixa-filmes', title: 'Filmes mais vistos da semana', path: 'films', size: 14 },
    ...filmGenreStrips,
  ],
};

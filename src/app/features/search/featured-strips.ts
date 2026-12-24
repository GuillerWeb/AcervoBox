import { BookList } from '../../core/api/search-api.service';
import { ItemType } from '../../shared/models/collection-entry';

export interface Strip {
  /** `id` do título da faixa na página. */
  id: string;
  title: string;
  /** Lista de livros da API; nula para os filmes da semana. */
  list: BookList | null;
  /** Quantos itens a lista tem, para reservar a altura antes de carregar. */
  size: number;
}

/** Faixas de cada aba da busca, na ordem em que aparecem (DEC-028, DEC-041). */
export const STRIPS: Record<ItemType, Strip[]> = {
  book: [
    { id: 'faixa-brasil', title: 'Clássicos da literatura brasileira', list: 'brasil', size: 14 },
    { id: 'faixa-mundo', title: 'Clássicos do mundo', list: 'mundo', size: 15 },
    { id: 'faixa-fantasia', title: 'Fantasia e ficção científica', list: 'fantasia', size: 15 },
    { id: 'faixa-cinema', title: 'Livros que viraram filme', list: 'cinema', size: 15 },
  ],
  film: [{ id: 'faixa-filmes', title: 'Filmes mais vistos da semana', list: null, size: 14 }],
};

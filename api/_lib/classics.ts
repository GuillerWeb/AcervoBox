import type { SearchPage } from '../../src/app/shared/models/search-result.js';
import { findGoogleBook } from './google-books.js';
import { ApiError } from './http.js';

/** Faixa fixa da tela de busca. Título, autor e ano da primeira edição. */
export const CLASSICS = [
  { title: 'Dom Casmurro', author: 'Machado de Assis', year: 1899 },
  { title: 'Memórias Póstumas de Brás Cubas', author: 'Machado de Assis', year: 1881 },
  { title: 'O Cortiço', author: 'Aluísio Azevedo', year: 1890 },
  { title: 'Iracema', author: 'José de Alencar', year: 1865 },
  { title: 'Vidas Secas', author: 'Graciliano Ramos', year: 1938 },
  { title: 'Macunaíma', author: 'Mário de Andrade', year: 1928 },
  { title: 'Grande Sertão: Veredas', author: 'Guimarães Rosa', year: 1956 },
  { title: 'A Hora da Estrela', author: 'Clarice Lispector', year: 1977 },
  { title: 'Capitães da Areia', author: 'Jorge Amado', year: 1937 },
  { title: 'O Quinze', author: 'Rachel de Queiroz', year: 1930 },
  { title: 'Triste Fim de Policarpo Quaresma', author: 'Lima Barreto', year: 1915 },
  { title: 'Os Sertões', author: 'Euclides da Cunha', year: 1902 },
  { title: 'Senhora', author: 'José de Alencar', year: 1875 },
  { title: 'O Ateneu', author: 'Raul Pompeia', year: 1888 },
];

/**
 * Procura cada clássico no Google Books. A capa e o código vêm de lá; título, autor
 * e ano vêm da lista, para não mostrar o ano de uma reedição. Livro não achado fica de fora.
 */
export async function brazilianClassics(key: string): Promise<SearchPage> {
  const found = await Promise.all(
    CLASSICS.map(({ title, author, year }) =>
      findGoogleBook(title, author, key).then(
        (book) => book && { ...book, title, creators: [author], year },
        () => null,
      ),
    ),
  );
  const results = found.filter((book) => book !== null);
  if (!results.length) throw new ApiError(502, 'upstream');
  return { source: 'google_books', page: 1, hasMore: false, results };
}

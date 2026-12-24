import type { SearchResult } from '../../src/app/shared/models/search-result.js';
import { type BookSearch, findGoogleBook } from './google-books.js';
import { ApiError, type RouteResult } from './http.js';

const WEEK = 7 * 86_400;
const FIVE_MINUTES = 300;

interface ListedBook {
  /** Título no Brasil, autor e ano da primeira edição, como aparecem na tela. */
  title: string;
  author: string;
  year: number;
  /** Só para a procura, quando a edição certa está no Google com outra grafia. */
  search?: Partial<BookSearch>;
}

/** Faixas fixas da tela de busca. A chave é o valor de `?lista=`. */
export const BOOK_LISTS = {
  brasil: [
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
    {
      title: 'Os Sertões',
      author: 'Euclides da Cunha',
      year: 1902,
      search: { title: 'Os Sertões: edição crítica comemorativa' },
    },
    { title: 'Senhora', author: 'José de Alencar', year: 1875 },
    {
      title: 'O Ateneu',
      author: 'Raul Pompeia',
      year: 1888,
      search: { title: 'O Ateneu: crônica de saudades' },
    },
  ],
  mundo: [
    { title: '1984', author: 'George Orwell', year: 1949 },
    { title: 'Crime e Castigo', author: 'Fiódor Dostoiévski', year: 1866 },
    { title: 'Orgulho e Preconceito', author: 'Jane Austen', year: 1813 },
    { title: 'Cem Anos de Solidão', author: 'Gabriel García Márquez', year: 1967 },
    { title: 'Dom Quixote', author: 'Miguel de Cervantes', year: 1605 },
    { title: 'O Morro dos Ventos Uivantes', author: 'Emily Brontë', year: 1847 },
    { title: 'Anna Kariênina', author: 'Liev Tolstói', year: 1878 },
    { title: 'A Metamorfose', author: 'Franz Kafka', year: 1915 },
    {
      title: 'O Estrangeiro',
      author: 'Albert Camus',
      year: 1942,
      search: { text: 'Record Meursault' },
    },
    {
      title: 'Madame Bovary',
      author: 'Gustave Flaubert',
      year: 1857,
      search: { title: 'Madame Bovary: Costumes de província' },
    },
    { title: 'Os Miseráveis', author: 'Victor Hugo', year: 1862 },
    {
      title: 'Moby Dick',
      author: 'Herman Melville',
      year: 1851,
      search: { title: 'Moby Dick, ou A baleia' },
    },
    { title: 'O Retrato de Dorian Gray', author: 'Oscar Wilde', year: 1890 },
    { title: 'Mrs. Dalloway', author: 'Virginia Woolf', year: 1925 },
    { title: 'O Velho e o Mar', author: 'Ernest Hemingway', year: 1952 },
  ],
  fantasia: [
    { title: 'O Hobbit', author: 'J. R. R. Tolkien', year: 1937 },
    { title: 'A Guerra dos Mundos', author: 'H. G. Wells', year: 1898 },
    {
      title: 'Fahrenheit 451',
      author: 'Ray Bradbury',
      year: 1953,
      search: { title: 'Fahrenheit 451 – Edição Especial', author: 'Bradbury' },
    },
    {
      title: 'A Mão Esquerda da Escuridão',
      author: 'Ursula K. Le Guin',
      year: 1969,
      search: { text: 'Aleph Gethen' },
    },
    { title: 'A Sociedade do Anel', author: 'J. R. R. Tolkien', year: 1954 },
    { title: 'Frankenstein', author: 'Mary Shelley', year: 1818 },
    { title: 'Admirável Mundo Novo', author: 'Aldous Huxley', year: 1932 },
    { title: 'Eu, Robô', author: 'Isaac Asimov', year: 1950 },
    { title: 'Fundação', author: 'Isaac Asimov', year: 1951, search: { text: 'Aleph' } },
    { title: 'O Leão, a Feiticeira e o Guarda-Roupa', author: 'C. S. Lewis', year: 1950 },
    { title: 'O Guia do Mochileiro das Galáxias', author: 'Douglas Adams', year: 1979 },
    { title: 'O Último Desejo', author: 'Andrzej Sapkowski', year: 1993 },
    { title: 'Neuromancer', author: 'William Gibson', year: 1984 },
    { title: 'A Guerra dos Tronos', author: 'George R. R. Martin', year: 1996 },
    { title: 'O Nome do Vento', author: 'Patrick Rothfuss', year: 2007 },
  ],
  cinema: [
    { title: 'O Poderoso Chefão', author: 'Mario Puzo', year: 1969 },
    { title: 'Clube da Luta', author: 'Chuck Palahniuk', year: 1996 },
    { title: 'O Iluminado', author: 'Stephen King', year: 1977 },
    { title: 'Cidade de Deus', author: 'Paulo Lins', year: 1997, search: { text: 'Planeta' } },
    {
      title: 'O Silêncio dos Inocentes',
      author: 'Thomas Harris',
      year: 1988,
      search: { title: 'O Silêncio dos Inocentes (Vol. 2 Trilogia Hannibal Lecter)' },
    },
    {
      title: 'Laranja Mecânica',
      author: 'Anthony Burgess',
      year: 1962,
      search: { title: 'A Laranja Mecânica' },
    },
    { title: 'Jurassic Park', author: 'Michael Crichton', year: 1990 },
    { title: 'Psicose', author: 'Robert Bloch', year: 1959 },
    {
      title: 'Forrest Gump',
      author: 'Winston Groom',
      year: 1986,
      search: { text: 'Aleph romance português' },
    },
    { title: 'O Diabo Veste Prada', author: 'Lauren Weisberger', year: 2003 },
    { title: 'Onde os Velhos Não Têm Vez', author: 'Cormac McCarthy', year: 2005 },
    { title: 'Garota Exemplar', author: 'Gillian Flynn', year: 2012 },
    {
      title: 'Bonequinha de Luxo',
      author: 'Truman Capote',
      year: 1958,
      search: { author: 'Capote' },
    },
    {
      title: 'Ensaio sobre a Cegueira',
      author: 'José Saramago',
      year: 1995,
      search: { title: 'Ensaio sobre a Cegueira (Edição de 30 anos)' },
    },
    {
      title: 'Androides Sonham com Ovelhas Elétricas?',
      author: 'Philip K. Dick',
      year: 1968,
      search: { title: 'Blade Runner' },
    },
  ],
} satisfies Record<string, ListedBook[]>;

export type BookList = keyof typeof BOOK_LISTS;

export function readBookList(params: URLSearchParams): BookList {
  const list = params.get('lista') ?? 'brasil';
  if (!Object.hasOwn(BOOK_LISTS, list)) throw new ApiError(400, 'invalid-param');
  return list as BookList;
}

/**
 * Procura cada livro da lista no Google Books. A capa e o código vêm de lá; título, autor
 * e ano vêm da lista, para não mostrar o ano de uma reedição. Livro não achado fica de fora.
 * A lista não muda, então vale por uma semana; se algum pedido falhou, só por cinco minutos.
 */
export async function bookList(list: BookList, key: string): Promise<RouteResult> {
  let failed = false;
  const search = async (book: ListedBook): Promise<SearchResult[]> => {
    const { title, author, year } = book;
    try {
      const found = await findGoogleBook({ title, author, ...book.search }, key);
      return found ? [{ ...found, title, creators: [author], year }] : [];
    } catch {
      failed = true;
      return [];
    }
  };
  const results = (await Promise.all(BOOK_LISTS[list].map(search))).flat();
  if (!results.length) throw new ApiError(502, 'upstream');
  return {
    body: { source: 'google_books', page: 1, hasMore: false, results },
    maxAge: failed ? FIVE_MINUTES : WEEK,
  };
}

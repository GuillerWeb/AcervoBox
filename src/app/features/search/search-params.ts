import { ParamMap, Params } from '@angular/router';
import { SearchQuery } from '../../core/api/search-api.service';
import { BookGenre, bookGenre } from '../../shared/models/book-genres';
import { ItemType } from '../../shared/models/collection-entry';
import { FilmGenre, filmGenre } from '../../shared/models/film-genres';

export function genreOf(type: ItemType, id: string): FilmGenre | BookGenre | undefined {
  return type === 'film' ? filmGenre(id) : bookGenre(id);
}

/** A busca fica na URL: dá para voltar, recarregar e mandar o link para alguém. */
export function queryFromUrl(params: ParamMap): SearchQuery {
  const text = (name: string) => params.get(name) ?? '';
  const page = Number(params.get('pagina'));
  const source = params.get('fonte');
  const type = params.get('tipo') === 'filme' ? 'film' : 'book';
  const query: SearchQuery = {
    type,
    text: text('q'),
    title: text('titulo'),
    author: text('autor'),
    isbn: text('isbn'),
    year: text('ano'),
    genre: genreOf(type, text('genero'))?.id ?? '',
    lang: text('idioma'),
    page: Number.isInteger(page) && page > 0 ? page : 1,
    source: source === 'open_library' || source === 'google_books' ? source : null,
  };
  return { ...query, genre: genreInUse(query) };
}

/** O contrário de `queryFromUrl`, sem os campos vazios nem os que não valem para o tipo. */
export function urlFromQuery(query: SearchQuery): Params {
  const book = query.type === 'book';
  const params = {
    tipo: book ? 'livro' : 'filme',
    q: query.text.trim(),
    titulo: book ? query.title.trim() : '',
    autor: book ? query.author.trim() : '',
    isbn: book ? query.isbn.trim() : '',
    genero: genreInUse(query),
    ano: book ? '' : query.year.trim(),
    idioma: query.lang,
    pagina: query.page > 1 ? String(query.page) : '',
    fonte: book && query.page > 1 ? (query.source ?? '') : '',
  };
  return Object.fromEntries(Object.entries(params).filter(([, value]) => value));
}

export function hasTerms(query: SearchQuery): boolean {
  return !!query.genre || hasWords(query);
}

function hasWords({ type, text, title, author, isbn }: SearchQuery): boolean {
  const words = type === 'book' ? [text, title, author, isbn] : [text];
  return words.some((word) => word.trim());
}

/** Nos livros o gênero é uma lista à parte: escrever algo toma o lugar dele. */
function genreInUse(query: SearchQuery): string {
  return query.type === 'book' && hasWords(query) ? '' : query.genre;
}

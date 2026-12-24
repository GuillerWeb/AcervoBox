import { ParamMap, Params } from '@angular/router';
import { SearchQuery } from '../../core/api/search-api.service';
import { filmGenre } from '../../shared/models/film-genres';

/** A busca fica na URL: dá para voltar, recarregar e mandar o link para alguém. */
export function queryFromUrl(params: ParamMap): SearchQuery {
  const text = (name: string) => params.get(name) ?? '';
  const page = Number(params.get('pagina'));
  const source = params.get('fonte');
  const type = params.get('tipo') === 'filme' ? 'film' : 'book';
  return {
    type,
    text: text('q'),
    title: text('titulo'),
    author: text('autor'),
    isbn: text('isbn'),
    year: text('ano'),
    genre: (type === 'film' && filmGenre(text('genero'))?.id) || '',
    lang: text('idioma'),
    page: Number.isInteger(page) && page > 0 ? page : 1,
    source: source === 'open_library' || source === 'google_books' ? source : null,
  };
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
    genero: book ? '' : query.genre,
    ano: book ? '' : query.year.trim(),
    idioma: query.lang,
    pagina: query.page > 1 ? String(query.page) : '',
    fonte: book && query.page > 1 ? (query.source ?? '') : '',
  };
  return Object.fromEntries(Object.entries(params).filter(([, value]) => value));
}

export function hasTerms(query: SearchQuery): boolean {
  const terms =
    query.type === 'book'
      ? [query.text, query.title, query.author, query.isbn]
      : [query.text, query.genre];
  return terms.some((term) => term.trim());
}

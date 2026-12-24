import { searchGoogleBooks } from '../_lib/google-books.js';
import { ApiError, readBookGenre, readLanguage, readPage, readText, route } from '../_lib/http.js';
import { searchBookGenre, searchOpenLibrary } from '../_lib/open-library.js';

const FIVE_MINUTES = 300;

export const GET = route(async (params) => {
  const query = {
    text: readText(params, 'q'),
    title: readText(params, 'title'),
    author: readText(params, 'author'),
    isbn: readIsbn(params),
    lang: readLanguage(params),
    page: readPage(params),
  };
  const genre = readBookGenre(params);
  const hasTerms = !!(query.text || query.title || query.author || query.isbn);
  // O gênero é uma lista própria, da Open Library, e não se junta aos outros campos.
  if (genre && hasTerms) throw new ApiError(400, 'invalid-param');
  if (genre) return { body: await searchBookGenre(genre, query.page) };
  if (!hasTerms) throw new ApiError(400, 'empty');

  // Da segunda página em diante, a tela pede a mesma fonte da primeira.
  const key = process.env['GOOGLE_BOOKS_API_KEY'];
  if (!key || params.get('source') === 'open_library') {
    return { body: await searchOpenLibrary(query) };
  }
  try {
    const body = await searchGoogleBooks(query, key);
    if (body.results.length || query.page > 1) return { body };
  } catch (error) {
    if (query.page > 1) throw error;
    // O Google falhou: usa a Open Library e tenta o Google de novo daqui a pouco.
    return { body: await searchOpenLibrary(query), maxAge: FIVE_MINUTES };
  }
  return { body: await searchOpenLibrary(query) };
});

function readIsbn(params: URLSearchParams): string {
  const isbn = readText(params, 'isbn').replace(/[\s-]/g, '').toUpperCase();
  if (isbn && !/^(\d{9}[\dX]|\d{13})$/.test(isbn)) throw new ApiError(400, 'invalid-isbn');
  return isbn;
}

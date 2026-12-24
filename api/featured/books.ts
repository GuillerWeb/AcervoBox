import { bookList, readBookList } from '../_lib/book-lists.js';
import { ApiError, readBookGenre, route } from '../_lib/http.js';
import { featuredBookGenre } from '../_lib/open-library.js';

export const GET = route(async (params) => {
  const genre = readBookGenre(params);
  if (genre) return { body: await featuredBookGenre(genre, 14) };

  const list = readBookList(params);
  const key = process.env['GOOGLE_BOOKS_API_KEY'];
  if (!key) throw new ApiError(503, 'missing-key');
  return bookList(list, key);
});

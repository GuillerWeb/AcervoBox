import { bookList, readBookList } from '../_lib/book-lists.js';
import { ApiError, route } from '../_lib/http.js';

export const GET = route(async (params) => {
  const list = readBookList(params);
  const key = process.env['GOOGLE_BOOKS_API_KEY'];
  if (!key) throw new ApiError(503, 'missing-key');
  return bookList(list, key);
});

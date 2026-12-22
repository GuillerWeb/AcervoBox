import { brazilianClassics } from '../_lib/classics.js';
import { ApiError, route } from '../_lib/http.js';

export const GET = route(async () => {
  const key = process.env['GOOGLE_BOOKS_API_KEY'];
  if (!key) throw new ApiError(503, 'missing-key');
  return { body: await brazilianClassics(key) };
});

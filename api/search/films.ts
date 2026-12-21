import { ApiError, readLanguage, readPage, readText, readYear, route } from '../_lib/http.js';
import { searchFilms } from '../_lib/tmdb.js';

export const GET = route(async (params) => {
  const text = readText(params, 'q');
  if (!text) throw new ApiError(400, 'empty');
  return {
    body: await searchFilms({
      text,
      year: readYear(params),
      lang: readLanguage(params) || 'pt-BR',
      page: readPage(params),
    }),
  };
});

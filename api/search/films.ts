import {
  ApiError,
  readFilmGenre,
  readLanguage,
  readPage,
  readText,
  readYear,
  route,
} from '../_lib/http.js';
import { searchFilms } from '../_lib/tmdb.js';

export const GET = route(async (params) => {
  const text = readText(params, 'q');
  const genre = readFilmGenre(params);
  if (!text && !genre) throw new ApiError(400, 'empty');
  return {
    body: await searchFilms({
      text,
      genre,
      year: readYear(params),
      lang: readLanguage(params) || 'pt-BR',
      page: readPage(params),
    }),
  };
});

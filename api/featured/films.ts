import { readFilmGenre, route } from '../_lib/http.js';
import { featuredFilms } from '../_lib/tmdb.js';

export const GET = route(async (params) => ({
  body: await featuredFilms(readFilmGenre(params), 14),
}));

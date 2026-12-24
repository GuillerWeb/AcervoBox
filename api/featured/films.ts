import { readGenre, route } from '../_lib/http.js';
import { featuredFilms } from '../_lib/tmdb.js';

export const GET = route(async (params) => ({ body: await featuredFilms(readGenre(params), 14) }));

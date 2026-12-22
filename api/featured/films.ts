import { route } from '../_lib/http.js';
import { trendingFilms } from '../_lib/tmdb.js';

export const GET = route(async () => ({ body: await trendingFilms(14) }));

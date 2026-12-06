import { TMDB_API_KEY } from './tmdb-key';

export const environment = {
  production: true,
  tmdb: {
    apiKey: TMDB_API_KEY,
    baseUrl: 'https://api.themoviedb.org/3',
    imageBaseUrl: 'https://image.tmdb.org/t/p',
    language: 'cs-CZ',
  },
};

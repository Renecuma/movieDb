import { TMDB_API_KEY } from './tmdb-key';

export const environment = {
  production: true,
  tmdb: {
    // The key lives in the gitignored tmdb-key.ts - paste it there.
    apiKey: TMDB_API_KEY,
    baseUrl: 'https://api.themoviedb.org/3',
    imageBaseUrl: 'https://image.tmdb.org/t/p',
    language: 'en-US',
  },
};

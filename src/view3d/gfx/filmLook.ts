/**
 * The film look (ADR-0173): `?look=film` draws it, anything else the game's usual look. Fixed for
 * the page's life, so what the other look needs is never built.
 */
export const FILM =
  typeof location !== 'undefined' && new URLSearchParams(location.search).get('look') === 'film';
/** Its own earth and ant; the game's page may lie under a path (ADR-0058). */
export const FILM_FILES = `${import.meta.env.BASE_URL}film/`;

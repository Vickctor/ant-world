/** Prototype switch: `?look=film` draws the proposed look, anything else today's. */
export const FILM =
  typeof location !== 'undefined' && new URLSearchParams(location.search).get('look') === 'film';
export const FILM_FILES = '/film/';

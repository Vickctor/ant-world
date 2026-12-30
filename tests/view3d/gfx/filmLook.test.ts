import { afterEach, describe, expect, it } from 'vitest';
import { closeFilmLook, openInFilmLook } from '../../support/filmLook';

describe('filmLook', () => {
  afterEach(closeFilmLook);

  it('is off unless the address asks for it', async () => {
    const { FILM } = await import('@view3d/gfx/filmLook');
    expect(FILM).toBe(false);
  });

  it('is on with ?look=film, its files under the page', async () => {
    openInFilmLook();
    const { FILM, FILM_FILES } = await import('@view3d/gfx/filmLook');
    expect(FILM).toBe(true);
    expect(FILM_FILES).toBe(`${import.meta.env.BASE_URL}film/`);
  });

  it('colours the nest deeper than the usual look does', async () => {
    const usual = (await import('@view3d/soil/soilPalette')).SOIL_LOOKS;
    openInFilmLook();
    const film = (await import('@view3d/soil/soilPalette')).SOIL_LOOKS;
    expect(film).toHaveLength(usual.length);
    // The first is air.
    for (let id = 1; id < film.length; id++)
      expect(film[id]?.color[0]).toBeLessThan(usual[id]?.color[0] ?? 0);
  });
});

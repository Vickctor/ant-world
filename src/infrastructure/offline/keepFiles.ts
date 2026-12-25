/**
 * Lets the browser keep the game's files (public/sw.js, ADR-0153): the next start takes them from
 * the disk, and works without a network. `base`: the game's own address, ending in a slash.
 * Called once the game runs, so it never slows a start; without it the game works as before.
 */
export async function keepFiles(base: string): Promise<void> {
  if (!('serviceWorker' in navigator)) return;
  try {
    await navigator.serviceWorker.register(`${base}sw.js`, { scope: base, updateViaCache: 'none' });
    const { active } = await navigator.serviceWorker.ready;
    const urls = performance.getEntriesByType('resource').map(({ name }) => name);
    active?.postMessage({ type: 'started', urls });
  } catch (error) {
    console.warn('Hangyavilág: the files are not kept for the next start', error);
  }
}

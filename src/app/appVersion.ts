declare const __APP_VERSION__: string;
declare const __BUILD_COMMIT__: string;

/** The version in package.json, set by Vite at build time (`define`). */
export const APP_VERSION: string = __APP_VERSION__;

/** The version and the commit it was built from, e.g. `0.0.0 (339a8fab)`. */
export const BUILD: string = `${__APP_VERSION__} (${__BUILD_COMMIT__})`;

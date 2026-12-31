/** A broken download is tried again after these waits (ms): a short cut in the network heals. */
const WAITS_MS: readonly number[] = [500, 2_000, 6_000];

/** The server answered, but not with the file: asking again would not help. */
export class NoSuchFile extends Error {}

/**
 * What `load` brings, trying again when the network breaks it off; the last error when it keeps
 * failing, or at once when the file is not there.
 */
export async function again<T>(load: () => Promise<T>, waits = WAITS_MS): Promise<T> {
  for (const wait of waits) {
    try {
      return await load();
    } catch (error) {
      if (error instanceof NoSuchFile) throw error;
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
  }
  return load();
}

/** The file at `url`, read whole by `read`: a cut can also come in the middle of it. */
export function download<T>(
  url: string,
  read: (response: Response) => Promise<T>,
  options?: RequestInit,
): Promise<T> {
  return again(async () => {
    const response = await fetch(url, options);
    if (response.ok) return read(response);
    const problem = `${url}: HTTP ${response.status}`;
    throw response.status >= 500 ? new Error(problem) : new NoSuchFile(problem);
  });
}

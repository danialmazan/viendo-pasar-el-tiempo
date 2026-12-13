// Match the registered native tiles, guide/film crops and postcard proofs to
// this release, including the Image fallback in browsers without WebGL.
export function tileURL(key) {
  const path = (key.startsWith("quick/") ? "" : "img/") + key + ".webp";
  return /^(?:quick\/)?(?:1622_|1927_|mayor|salamanca)/.test(key)
    ? path + "?v=" + __RELEASE__
    : path;
}

// A transient transport failure must not leave the map permanently on the preview.
export async function asset(url, type, signal) {
  if (url.endsWith(".json")) url += "?v=" + __RELEASE__;
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(url, { signal });
      if (!response.ok) throw new Error(url + " " + response.status);
      return await response[type]();
    } catch (error) {
      if (signal?.aborted || attempt === 2) throw error;
      await new Promise((resolve) => setTimeout(resolve, 200 * (attempt + 1)));
    }
  }
}

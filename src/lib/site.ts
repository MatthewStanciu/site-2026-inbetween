export function getSocialOrigin(url: URL, site?: URL) {
  if (import.meta.env.DEV) return url.origin;
  if (process.env.VERCEL_ENV === 'preview' && process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  return (site ?? url).origin;
}

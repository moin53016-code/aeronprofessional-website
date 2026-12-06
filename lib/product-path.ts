export function getProductPath(
  slug: string
): string {
  return `/products/${encodeURIComponent(slug)}`;
}
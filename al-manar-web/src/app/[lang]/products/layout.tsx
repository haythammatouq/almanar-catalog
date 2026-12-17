/**
 * The catalog, product, brand and warehouse pages. The inquiry pail, the product popup and the brush cursor
 * live in the locale layout, so the homepage catalog has them too. It reads no params, so a page's
 * notFound() still answers with a real 404.
 */
export default function ProductsLayout({ children }: { children: React.ReactNode }) {
  return children;
}

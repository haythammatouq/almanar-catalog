import { category as categorySchema, product as productSchema, type Category, type Product } from "./schema";
import { categories as rawCategories } from "./catalog/categories";
import { fixtures } from "./catalog/fixtures";
import { products as rawProducts } from "./catalog/products";

/**
 * Replaceable data-access layer. Swap these functions for a CMS client later;
 * components only depend on this interface.
 *
 * Fixtures and draft categories are visible only when AM_SHOW_FIXTURES=1, or in
 * `next dev` unless AM_SHOW_FIXTURES=0. Production builds never include them.
 */
export const showFixtures = process.env.AM_SHOW_FIXTURES
  ? process.env.AM_SHOW_FIXTURES === "1" && process.env.NODE_ENV !== "production"
  : process.env.NODE_ENV === "development";

const allProducts: Product[] = [...rawProducts, ...(showFixtures ? fixtures : [])].map((p) => productSchema.parse(p));
const allCategories: Category[] = rawCategories.map((c) => categorySchema.parse(c));

const visibleProducts = allProducts.filter((p) => p.status === "published" || (showFixtures && p.status === "fixture"));

export function getCategories(): Category[] {
  return allCategories
    .filter((c) => c.status === "published" || (showFixtures && visibleProducts.some((p) => p.categoryId === c.id)))
    .filter((c) => visibleProducts.some((p) => p.categoryId === c.id))
    .sort((a, b) => a.order - b.order);
}

export function getCategory(slug: string) {
  return getCategories().find((c) => c.slug === slug);
}

export function getCategoryById(id: string) {
  return allCategories.find((c) => c.id === id);
}

export function getProducts(filter?: { categoryId?: string }) {
  return visibleProducts.filter((p) => !filter?.categoryId || p.categoryId === filter.categoryId);
}

export function getProduct(slug: string) {
  return visibleProducts.find((p) => p.slug === slug);
}

export function getRelated(p: Product) {
  return p.related.map((id) => visibleProducts.find((x) => x.id === id)).filter((x): x is Product => !!x);
}

/** Only real, approved products are indexable. */
export function getIndexableProducts() {
  return allProducts.filter((p) => p.status === "published");
}

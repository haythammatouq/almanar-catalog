import type { ProductInput as Product } from "../schema";

/**
 * Approved, real products go here (status "published"), or are imported from
 * `catalog-import.template.json` / `.csv`. Empty until the client supplies
 * product names, sizes, photography and technical data.
 */
export const products: Product[] = [];

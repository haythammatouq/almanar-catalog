# Product data schema

The code is `al-manar-web/src/data/schema.ts` (Zod). The data-access layer is `src/data/repository.ts`, the only module that pages use, so it can be swapped for a CMS client.

## Entities

- **Category:** `id`, `slug`, `name{ar,en}`, `description?`, `image?`, `order`, `status`, `source?`.
- **Product:** `id`, `slug`, `sku?`, `name`, `short?`, `description?`, `categoryId`, `image?`, `gallery[]`, `variants[]`, `features[]`, `applications[]`, `technical[{label,value}]`, `storage?`, `safety?`, `documents[]`, `related[]` (IDs), `featured`, `status`, `source?`, `seo?`.
- **Variant:** `id`, `sku?`, `size{value, unit: L|mL|kg|g|gal}`, `label?`, `image?`.
- **Media:** `src`, `alt{ar,en}`, `width`, `height`, `kind: photo|render|visualization`. Renders are never presented as photos.
- **Document:** `type: TDS|SDS|brochure|certificate|other`, `title`, `href`, `lang`.

## Publication rules

| status | Production | `next dev` |
|---|---|---|
| `published` | Shown, indexable, in the sitemap | Shown |
| `draft` | Hidden | Hidden (categories appear only when they contain visible products) |
| `fixture` | **Never shown** (checked by unit and end-to-end tests) | Shown, with a yellow "development fixture" badge and noindex |

To override this locally, set `AM_SHOW_FIXTURES=0` or `AM_SHOW_FIXTURES=1`. The flag is ignored in production.

Fields left unknown stay `undefined`, and their UI sections are hidden. Never fill in drying times, coverage, VOC, weights, certifications or prices without approved sources.

## Adding real products

1. Change the category's `status` to `"published"` in `src/data/catalog/categories.ts`, once approved.
2. Add product objects to `src/data/catalog/products.ts` with `status: "published"` and a `source` that names the approving document or person.
3. Put images in `public/media/products/<slug>/` with real width and height.
4. Run `npm test` and `npm run build`. Zod validates every entry when it loads.

## Import template (JSON)

```json
{
  "id": "p-001", "slug": "example-slug", "categoryId": "interior", "status": "draft",
  "name": { "ar": "…", "en": "…" },
  "variants": [{ "id": "p-001-18l", "size": { "value": 18, "unit": "L" } }],
  "source": "Client catalogue PDF, page N"
}
```

The CSV equivalent: `id,slug,categoryId,status,name_ar,name_en,short_ar,short_en,sizes` (for example `4L|18L`), `source`.

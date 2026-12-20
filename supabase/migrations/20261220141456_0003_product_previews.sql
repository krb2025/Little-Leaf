/*
# Add preview images to products

1. Why
- The product form already uploads a cover image and one private digital file.
- This change lets the Owner upload additional preview images that customers
  can view on the product details screen, without touching existing data.

2. Modified Tables
- `products`: adds a `preview_images` jsonb column (list of image entries:
  [{ url, path }]), defaulting to an empty list. Existing rows are unaffected.

3. Security
- No new tables, buckets or policies. `preview_images` is covered by the
  existing products RLS policies (public read of published rows via
  `products_read`; owner-only writes via `products_insert`/`products_update`).
- Preview images live in the existing public `product-images` bucket; the
  private `product-files` bucket (digital downloads) is untouched.
- Grants: none needed — column-level grants were not restricted before, and
  authenticated owner INSERT/UPDATE privileges already cover all columns.
*/

alter table products add column if not exists preview_images jsonb not null default '[]'::jsonb;
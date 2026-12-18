-- Makers can add products to their own stall. A new product starts as a hidden draft:
-- approved_at, featured and is_sample can't be set on insert, so it is never published,
-- featured or marked as a sample on creation. Publishing is the existing approval update.
grant insert (
  maker_id, name_en, name_ar, category, price_aed, size_label, strength, in_stock,
  occasions, scent_notes, description_en, description_ar, how_to_use_en, how_to_use_ar,
  story_en, story_ar, image_url
) on public.products to authenticated;

create policy "Makers can add products to their own stall" on public.products
  for insert to authenticated
  with check (maker_id in (select private.user_maker_ids()));

-- Record who created each product, as for new contacts and questions.
drop trigger audit_products on public.products;
create trigger audit_products after insert or update on public.products
  for each row execute function private.audit_maker_change();

-- Makers can add products to their own stall. A new product starts as a hidden draft:
-- makers may set only its name, category and price here, so it is never approved,
-- featured or marked as a sample on creation. Publishing is the existing approval update.
grant insert (maker_id, name_en, name_ar, category, price_aed) on public.products to authenticated;

create policy "Makers can add products to their own stall" on public.products
  for insert to authenticated
  with check (maker_id in (select private.user_maker_ids()));

-- Record who created each product, as for new contacts and questions.
drop trigger audit_products on public.products;
create trigger audit_products after insert or update on public.products
  for each row execute function private.audit_maker_change();

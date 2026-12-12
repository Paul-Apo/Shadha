-- Only metadata is retained. In particular no old or new contact values are copied.
create table public.audit_log (
  id bigint generated always as identity primary key,
  changed_at timestamptz not null default now(),
  actor_id uuid not null,
  maker_id uuid not null,
  relation_name text not null,
  record_id uuid not null,
  field text not null,
  channel public.contact_channel
);
alter table public.audit_log enable row level security;
revoke all on public.audit_log from anon, authenticated;
grant select on public.audit_log to service_role;

create function private.audit_maker_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid;
  actor uuid := auth.uid();
  row_data jsonb := to_jsonb(new);
begin
  if actor is null then return new; end if;
  if tg_table_name = 'makers' then
    owner_id := new.id;
  elsif tg_table_name = 'product_faq' then
    select maker_id into owner_id from public.products where id = new.product_id;
  else
    owner_id := new.maker_id;
  end if;
  insert into public.audit_log(actor_id,maker_id,relation_name,record_id,field,channel)
    select actor, owner_id, tg_table_name, new.id, item.key,
      (row_data ->> 'channel')::public.contact_channel
    from jsonb_each(row_data) item
    where item.key not in ('id','maker_id','product_id','created_at','updated_at')
      and item.value is distinct from (to_jsonb(old) -> item.key);
  return new;
end;
$$;
revoke execute on function private.audit_maker_change() from public, anon, authenticated;
create trigger audit_makers after update on public.makers
  for each row execute function private.audit_maker_change();
create trigger audit_contacts after insert or update on public.maker_contacts
  for each row execute function private.audit_maker_change();
create trigger audit_products after update on public.products
  for each row execute function private.audit_maker_change();
create trigger audit_faq after insert or update on public.product_faq
  for each row execute function private.audit_maker_change();

-- New channels and questions start private. Publishing is a separate update.
grant insert (maker_id,channel,label,value) on public.maker_contacts to authenticated;
create policy "Add own contact channels" on public.maker_contacts for insert to authenticated
  with check (maker_id in (select private.user_maker_ids()));
grant insert (product_id,question_en,question_ar,answer_en,answer_ar) on public.product_faq to authenticated;
create policy "Add questions to own products" on public.product_faq for insert to authenticated
  with check (product_id in (select id from public.products where maker_id in (select private.user_maker_ids())));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
  values ('product-images','product-images',true,2097152,array['image/jpeg','image/png','image/webp']);
-- The API uses new random filenames. Objects are immutable, never overwritten.
create policy "Upload images in own maker folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images'
    and (storage.foldername(name))[1] in (select private.user_maker_ids()::text)
    and array_length(storage.foldername(name),1) = 1
    and lower(storage.extension(name)) in ('jpg','jpeg','png','webp'));

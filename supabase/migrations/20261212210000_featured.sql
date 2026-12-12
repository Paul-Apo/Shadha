alter table public.products
  add column featured boolean not null default false,
  add column featured_note_en varchar(140),
  add column featured_note_ar varchar(140);

grant update (featured, featured_note_en, featured_note_ar)
  on public.products to authenticated;

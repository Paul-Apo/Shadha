alter table public.products
  add column image_credit_author text,
  add column image_credit_source text,
  add column image_credit_url text,
  add column image_license text,
  add constraint product_photo_credit_complete check (
    (image_credit_source is null and image_credit_url is null and image_license is null)
    or (image_url is not null and image_credit_author is not null
      and image_credit_source is not null and image_credit_url is not null and image_license is not null
      and case image_credit_source
        when 'Wikimedia Commons' then image_credit_url like 'https://commons.wikimedia.org/wiki/File:%'
        when 'Unsplash' then image_credit_url like 'https://unsplash.com/photos/%'
        when 'Pexels' then image_credit_url like 'https://www.pexels.com/photo/%'
        else false end)
  );

-- Maker edits have no grant on credit columns. Never carry a previous photographer
-- over to a replacement upload, even when the edit bypasses the studio.
create function private.clear_replaced_photo_credit() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.image_url is null or (new.image_url is distinct from old.image_url
    and new.image_credit_url is not distinct from old.image_credit_url
    and new.image_credit_author is not distinct from old.image_credit_author) then
    new.image_credit_author := null;
    new.image_credit_source := null;
    new.image_credit_url := null;
    new.image_license := null;
  end if;
  return new;
end;
$$;
revoke execute on function private.clear_replaced_photo_credit() from public, anon, authenticated;
create trigger clear_replaced_photo_credit before update of image_url on public.products
  for each row execute function private.clear_replaced_photo_credit();

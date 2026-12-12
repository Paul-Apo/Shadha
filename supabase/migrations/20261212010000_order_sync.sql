alter table public.orders
  add column sync_key uuid unique,
  add column local_order_no text check (local_order_no ~ '^L-[0-9]{3,12}$');

-- Serialize retries, including two tabs replaying the same queue after a restart.
create function public.sync_order(p_key uuid, p_local text, p_kiosk text,
  p_language public.kiosk_language, p_order jsonb)
returns uuid language plpgsql set search_path = '' as $$
declare
  visit uuid;
  placed uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_key::text, 1));
  select id into placed from public.orders where sync_key = p_key;
  if found then return placed; end if;

  insert into public.sessions (language, kiosk_id)
    values (p_language, p_kiosk) returning id into visit;
  select id into strict placed from public.checkout_session(visit, jsonb_build_array(p_order), 300);
  update public.orders set sync_key = p_key, local_order_no = p_local where id = placed;
  return placed;
end;
$$;

revoke execute on function public.sync_order(uuid,text,text,public.kiosk_language,jsonb)
  from public, anon, authenticated;
grant execute on function public.sync_order(uuid,text,text,public.kiosk_language,jsonb) to service_role;

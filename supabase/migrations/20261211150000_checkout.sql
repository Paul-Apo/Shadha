-- Checkout: one order per maker, numbered SH-001, SH-002, ... per maker per
-- day (UAE time), so numbers stay short enough to say at the counter.

alter table public.orders
  add column order_day date not null default ((now() at time zone 'Asia/Dubai')::date);

alter table public.orders drop constraint orders_maker_id_order_no_key;
alter table public.orders add constraint orders_maker_day_order_no_key unique (maker_id, order_day, order_no);

-- Places a visit's orders and ends the visit, all in one transaction.
--
-- p_orders is a JSON array of { maker_id, items, total_aed }, one per maker,
-- with prices already taken from the approved catalog by the API.
-- Raises 'session_not_found' (P0002) for an unknown session, and
-- 'session_ended' (P0001) for one that has ended or been idle for more than
-- p_inactivity_seconds.
create function public.checkout_session(
  p_session_id uuid,
  p_orders jsonb,
  p_inactivity_seconds integer
)
returns setof public.orders
language plpgsql
set search_path = ''
as $$
declare
  v_session public.sessions;
  v_order jsonb;
  v_maker_id uuid;
  v_day date := (now() at time zone 'Asia/Dubai')::date;
  v_next integer;
begin
  if jsonb_typeof(p_orders) is distinct from 'array' or jsonb_array_length(p_orders) = 0 then
    raise exception 'empty_basket' using errcode = '22023';
  end if;

  -- Lock the visit so two checkouts can't both go through.
  select * into v_session from public.sessions where id = p_session_id for update;
  if not found then
    raise exception 'session_not_found' using errcode = 'P0002';
  end if;
  if v_session.ended_at is not null
    or v_session.last_active_at <= now() - make_interval(secs => p_inactivity_seconds) then
    raise exception 'session_ended' using errcode = 'P0001';
  end if;

  update public.sessions set ended_at = now() where id = p_session_id;

  for v_order in select value from jsonb_array_elements(p_orders) loop
    v_maker_id := (v_order ->> 'maker_id')::uuid;

    -- Serialise numbering per maker and day.
    perform pg_advisory_xact_lock(hashtextextended(v_maker_id::text || v_day::text, 0));
    select coalesce(max(substring(order_no from 4)::integer), 0) + 1 into v_next
      from public.orders
      where maker_id = v_maker_id and order_day = v_day and order_no ~ '^SH-[0-9]+$';

    return query
      insert into public.orders (session_id, maker_id, order_no, order_day, items, total_aed)
      values (
        p_session_id,
        v_maker_id,
        'SH-' || lpad(v_next::text, 3, '0'),
        v_day,
        v_order -> 'items',
        (v_order ->> 'total_aed')::numeric
      )
      returning *;
  end loop;
end;
$$;

revoke execute on function public.checkout_session(uuid, jsonb, integer) from public, anon, authenticated;
grant execute on function public.checkout_session(uuid, jsonb, integer) to service_role;

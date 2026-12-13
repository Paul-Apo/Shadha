alter type public.order_status add value if not exists 'ready';
alter table public.orders add column alert_claimed_at timestamptz;

-- Only the status of open orders can be changed by their maker.
grant update(status) on public.orders to authenticated;
create policy "Advance own open orders" on public.orders for update to authenticated
  using (maker_id in (select private.user_maker_ids()) and status::text in ('pending','ready'))
  with check (maker_id in (select private.user_maker_ids()) and status::text in ('ready','fulfilled'));

create table public.push_subscriptions (
  maker_id uuid not null,
  user_id uuid not null default auth.uid(),
  endpoint text not null check (length(endpoint) between 10 and 2048),
  p256dh text not null check (length(p256dh) = 87),
  auth text not null check (length(auth) = 22),
  primary key (maker_id,user_id,endpoint),
  foreign key (maker_id,user_id) references public.maker_users(maker_id,user_id) on delete cascade
);
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from public, anon, authenticated;
grant select, insert, update, delete on public.push_subscriptions to authenticated;
grant select,delete on public.push_subscriptions to service_role;
create policy "Own devices at linked stalls" on public.push_subscriptions for all to authenticated
  using (user_id = (select auth.uid()) and maker_id in (select private.user_maker_ids()))
  with check (user_id = (select auth.uid()) and maker_id in (select private.user_maker_ids()));

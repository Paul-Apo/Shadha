-- A trial is a request for assistance, independent of checkout.
create table public.product_trials (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  maker_id uuid not null references public.makers(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (session_id, product_id)
);
create index product_trials_maker_time on public.product_trials(maker_id, created_at desc);
create index product_trials_product on public.product_trials(product_id);
alter table public.product_trials enable row level security;
revoke all on public.product_trials from public, anon, authenticated;
grant select, insert on public.product_trials to service_role;
grant select(id, maker_id, product_id, created_at) on public.product_trials to authenticated;
create policy "Operators see trial requests for their stall" on public.product_trials
  for select to authenticated using (maker_id in (select private.user_maker_ids()));

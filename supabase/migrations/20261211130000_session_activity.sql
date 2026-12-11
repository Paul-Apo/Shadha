-- Track when a kiosk visit was last active, so the API can treat a visit that
-- has gone quiet as ended.
alter table public.sessions
  add column last_active_at timestamptz not null default now();

alter table public.sessions
  add constraint sessions_last_active_after_start check (last_active_at >= started_at);

-- Every write to a session marks it active, and ending a session stamps the
-- database's clock. Using the database clock (not the API server's) keeps the
-- timestamps consistent with started_at even if the two clocks drift.
create function public.touch_session()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.last_active_at = now();
  if new.ended_at is not null and old.ended_at is null then
    new.ended_at = now();
  end if;
  return new;
end;
$$;

revoke execute on function public.touch_session() from public, anon, authenticated;

create trigger sessions_touch before update on public.sessions
  for each row execute function public.touch_session();

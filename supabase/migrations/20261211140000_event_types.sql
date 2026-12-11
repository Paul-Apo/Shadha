-- More anonymous event types, and the maker an event is about (reorder taps
-- belong to a maker rather than a product).
alter type public.event_type rename value 'reorder_tapped' to 'reorder_tap';
alter type public.event_type add value if not exists 'checkout';
alter type public.event_type add value if not exists 'recap_opened';

alter table public.events
  add column maker_id uuid references public.makers (id) on delete set null;

create index events_maker_id_idx on public.events (maker_id);

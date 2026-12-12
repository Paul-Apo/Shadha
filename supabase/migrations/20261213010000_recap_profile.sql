alter type public.event_type add value if not exists 'vcard_saved';
alter type public.event_type add value if not exists 'instagram_tap';

alter table public.makers add column recap_photo boolean not null default false;
grant update (recap_photo) on public.makers to authenticated;

-- Keep the composite key used by push subscriptions. Reject conflicting
-- assignments even when two invitations arrive at the same time.
alter table public.maker_users
  add constraint one_operator_per_stall unique (maker_id),
  add constraint one_stall_per_operator unique (user_id);

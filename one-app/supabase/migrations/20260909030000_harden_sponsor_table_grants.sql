begin;

revoke all on table public.sponsor_campaigns from public, anon, authenticated;
grant select on table public.sponsor_campaigns to authenticated;

revoke all on table public.sponsor_reward_redemptions from public, anon, authenticated;
grant select on table public.sponsor_reward_redemptions to authenticated;

commit;
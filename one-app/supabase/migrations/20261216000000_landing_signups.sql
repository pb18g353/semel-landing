-- Landing page waitlist signups (public insert, no read access for anon/authenticated).
create table if not exists public.landing_signups (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  source text not null default 'landing',
  created_at timestamptz not null default clock_timestamp(),
  constraint landing_signups_email_check check (email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  constraint landing_signups_email_unique unique (email)
);

alter table public.landing_signups enable row level security;

revoke all on public.landing_signups from anon, authenticated;

-- Public waitlist form inserts via the landing edge function (service role),
-- so no insert policy is needed here.
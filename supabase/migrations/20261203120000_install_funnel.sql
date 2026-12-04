-- Where new players stop: one row per new install (a random id of its own), with when it
-- reached each step of the first launch. No name, no IP: four dates and the app version.
create table public.install_funnel (
  device_id uuid primary key,
  app_version text,
  opened_at timestamptz,
  welcome_at timestamptz,
  first_card_at timestamptz,
  validated_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.install_funnel enable row level security;

-- Records `step` for this install (only its first time; later calls change nothing).
create or replace function public.funnel_step(device_id uuid, step text, app_version text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform private.hit('funnel_step', 60);
  if funnel_step.step not in ('open', 'welcome', 'first_card', 'validated') then
    raise exception 'unknown step';
  end if;
  insert into public.install_funnel (device_id, app_version)
  values (funnel_step.device_id, left(funnel_step.app_version, 20))
  on conflict (device_id) do nothing;
  update public.install_funnel f set
    opened_at = case when funnel_step.step = 'open' then coalesce(f.opened_at, now()) else f.opened_at end,
    welcome_at = case when funnel_step.step = 'welcome' then coalesce(f.welcome_at, now()) else f.welcome_at end,
    first_card_at = case when funnel_step.step = 'first_card' then coalesce(f.first_card_at, now()) else f.first_card_at end,
    validated_at = case when funnel_step.step = 'validated' then coalesce(f.validated_at, now()) else f.validated_at end
  where f.device_id = funnel_step.device_id;
end;
$$;

revoke all on function public.funnel_step(uuid, text, text) from public;
grant execute on function public.funnel_step(uuid, text, text) to anon, authenticated;

-- Read with:
--   select count(*) installs, count(welcome_at) welcome, count(first_card_at) first_card, count(validated_at) validated
--   from public.install_funnel where opened_at > now() - interval '30 days';

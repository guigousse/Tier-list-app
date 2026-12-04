-- The rewarded ad, once a day and paid at once.
--
-- 1. Once a day instead of once a week: the next ad pays from midnight, Paris time.
-- 2. The app claims the reward itself as soon as the ad says it was watched to its end
--    (public.ad_claim), with the ticket the ad carried: the player sees the energy at
--    once instead of waiting for AdMob's callback (which may come late, or not at all
--    when the unit's server-side verification isn't set). The callback still works:
--    whichever comes first pays, the ticket is then used and the other pays nothing.
--    Only a wallet App Attest vouched for gets a ticket, and a wallet is paid once a day.

-- When the wallet can be paid its next ad: null if it can now (no ad paid since midnight in Paris).
create or replace function private.ad_next_at(wallet uuid)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when exists (
      select 1 from public.ad_rewards a
      where a.wallet_id = ad_next_at.wallet
        and a.created_at >= date_trunc('day', now() at time zone 'Europe/Paris') at time zone 'Europe/Paris'
    )
    then (date_trunc('day', now() at time zone 'Europe/Paris') + interval '1 day') at time zone 'Europe/Paris'
  end;
$$;

-- Pays the ad. Returns 'credited', or why not: 'already' (this transaction was paid),
-- 'unknown', 'used', 'expired' (the ticket), 'today' (an ad was already paid today).
create or replace function private.ad_credit(ticket text, transaction_id text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  k public.ad_tickets;
begin
  if transaction_id is null or transaction_id = '' then
    return 'unknown';
  end if;
  if exists (select 1 from public.ad_rewards a where a.transaction_id = ad_credit.transaction_id) then
    return 'already';
  end if;
  select * into k from public.ad_tickets t where t.ticket = ad_credit.ticket for update;
  if not found then
    return 'unknown';
  end if;
  if k.used_at is not null then
    return 'used';
  end if;
  if k.expires_at < now() then
    return 'expired';
  end if;
  -- The wallet locked: two tickets redeemed at once can't both pass the daily limit.
  perform 1 from public.credit_wallets w where w.id = k.wallet_id for update;
  if private.ad_next_at(k.wallet_id) is not null then
    return 'today';
  end if;
  begin
    insert into public.ad_rewards (wallet_id, transaction_id) values (k.wallet_id, ad_credit.transaction_id);
  exception when unique_violation then
    return 'already';
  end;
  update public.ad_tickets t set used_at = now() where t.ticket = k.ticket;
  perform public.wallet_grant(k.wallet_id, 5, 'ad:' || ad_credit.transaction_id);
  return 'credited';
end;
$$;

-- The app's claim right after the ad: { result, balance, available, next_at }.
-- result 'credited' (paid now), 'already' (claimed before) or 'used' (AdMob's callback paid it
-- first) all mean the ad is paid.
create or replace function public.ad_claim(wallet text, ticket text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.wallet_of(ad_claim.wallet);
  owner uuid;
  r text;
  next_at timestamptz;
begin
  perform private.hit('ad_claim', 30);
  if me is null then
    raise exception 'unknown wallet';
  end if;
  if (select w.attest_key_id from public.credit_wallets w where w.id = me) is null then
    raise exception 'unverified';
  end if;
  -- Only the wallet the ticket was given to can claim it.
  select k.wallet_id into owner from public.ad_tickets k where k.ticket = ad_claim.ticket;
  if owner is distinct from me then
    r := 'unknown';
  else
    r := private.ad_credit(ad_claim.ticket, 'claim:' || ad_claim.ticket);
  end if;
  next_at := private.ad_next_at(me);
  return jsonb_build_object(
    'result', r,
    'balance', (select w.balance from public.credit_wallets w where w.id = me),
    'available', next_at is null,
    'next_at', next_at
  );
end;
$$;

revoke all on function private.ad_next_at(uuid) from public, anon, authenticated;
revoke all on function private.ad_credit(text, text) from public, anon, authenticated;
revoke all on function public.ad_claim(text, text) from public;
grant execute on function public.ad_claim(text, text) to anon, authenticated;

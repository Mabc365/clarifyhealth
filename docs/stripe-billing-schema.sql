-- Additive Stripe billing schema; retain legacy memberships.
create table if not exists public.stripe_billing_accounts (
  user_id uuid primary key references auth.users(id) on delete restrict,
  customer_id text unique,
  checkout_key uuid not null default gen_random_uuid(),
  checkout_tier text check (checkout_tier in ('tier1','tier2')),
  checkout_session_id text,
  subscription_id text unique,
  risk_hold boolean not null default false,
  last_observed_at timestamptz not null default '-infinity'
);
alter table public.stripe_billing_accounts enable row level security;
revoke all on public.stripe_billing_accounts from anon, authenticated;
grant select, insert, update, delete on public.stripe_billing_accounts to service_role;

-- Preserve old Whop identifiers and gate writes against active legacy memberships.
create or replace function public.stripe_sync_entitlement(
 p_user uuid, p_customer text, p_subscription text, p_tier text,
 p_status text, p_observed_at timestamptz, p_risk boolean
) returns void language plpgsql security invoker set search_path = public as $$
declare a public.stripe_billing_accounts%rowtype;
begin
 select * into a from stripe_billing_accounts where user_id=p_user and customer_id=p_customer for update;
 if not found then raise exception 'Unmapped billing customer'; end if;
 if p_risk then
   update stripe_billing_accounts set risk_hold=true where user_id=p_user;
   update subscriptions set status='inactive', tier='free', updated_at=now()
     where user_id=p_user and whop_membership_id is null;
   return;
 end if;
 if p_observed_at < a.last_observed_at then return; end if;
 if exists (select 1 from subscriptions where user_id=p_user and whop_membership_id is not null and status='active') then
   raise exception 'Active legacy membership requires reconciliation';
 end if;
 update stripe_billing_accounts set subscription_id=p_subscription,
   last_observed_at=p_observed_at where user_id=p_user;
 insert into subscriptions(user_id,plan_id,tier,status,updated_at)
 values(p_user,p_tier,case when a.risk_hold or p_status<>'active' then 'free' else p_tier end,
   case when a.risk_hold then 'inactive' else p_status end,now())
 on conflict(user_id) do update set plan_id=excluded.plan_id,tier=excluded.tier,
   status=excluded.status,updated_at=now(),whop_membership_id=null
 where subscriptions.whop_membership_id is null or subscriptions.status<>'active';
end $$;
revoke execute on function public.stripe_sync_entitlement(uuid,text,text,text,text,timestamptz,boolean) from public,anon,authenticated;
grant execute on function public.stripe_sync_entitlement(uuid,text,text,text,text,timestamptz,boolean) to service_role;

-- Protect Stripe-owned entitlements from delayed legacy provider writes.
create or replace function public.prevent_legacy_stripe_overwrite() returns trigger language plpgsql security invoker set search_path=public as $$
begin
  if new.whop_membership_id is not null and exists(select 1 from stripe_billing_accounts where user_id=new.user_id and subscription_id is not null) then
    raise exception 'Stripe-owned subscription cannot be overwritten by legacy provider';
  end if;
  return new;
end $$;
revoke execute on function public.prevent_legacy_stripe_overwrite() from public,anon,authenticated;
grant execute on function public.prevent_legacy_stripe_overwrite() to service_role;
drop trigger if exists prevent_legacy_stripe_overwrite on public.subscriptions;
create trigger prevent_legacy_stripe_overwrite before insert or update on public.subscriptions for each row execute function public.prevent_legacy_stripe_overwrite();

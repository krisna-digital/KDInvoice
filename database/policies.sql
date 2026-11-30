-- ============================================================
-- KRISNA DIGITAL INVOICE — RLS Policies
-- ============================================================

alter table public.profiles enable row level security;
alter table public.app_settings enable row level security;
alter table public.customers enable row level security;
alter table public.units enable row level security;
alter table public.payment_methods enable row level security;
alter table public.invoice_counters enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_items enable row level security;
alter table public.payments enable row level security;

-- Grant hak akses dasar (sering jadi penyebab "permission denied")
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant select, insert, update, delete on public.app_settings, public.customers, public.units,
  public.payment_methods, public.invoice_counters, public.invoices,
  public.invoice_items, public.payments, public.profiles to anon;

-- Helper: is admin (kompatibel lama; profil dibuat otomatis via ensure_profile)
create or replace function public.is_admin()
returns boolean
language sql
stable
as $$
  select auth.role() = 'authenticated';
$$;

-- Profiles
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles for select using (id = auth.uid());
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles for update using (id = auth.uid());

-- All data tables: only admin
do $$
declare t text;
begin
  for t in select unnest(array['app_settings','customers','units','payment_methods','invoice_counters','invoices']) loop
    execute format('drop policy if exists "%s_admin_all" on public.%I;', t, t);
    execute format('create policy "%s_admin_all" on public.%I for all using (public.is_admin()) with check (public.is_admin());', t, t);
  end loop;
end $$;

-- invoice_items
drop policy if exists "invoice_items_admin_all" on public.invoice_items;
create policy "invoice_items_admin_all" on public.invoice_items for all
  using (public.is_admin()) with check (public.is_admin());

-- payments
drop policy if exists "payments_admin_all" on public.payments;
create policy "payments_admin_all" on public.payments for all
  using (public.is_admin()) with check (public.is_admin());

-- Storage bucket policies (run after creating bucket 'krisna-assets')
-- insert into storage.buckets (id, name, public) values ('krisna-assets','krisna-assets', false) on conflict do nothing;
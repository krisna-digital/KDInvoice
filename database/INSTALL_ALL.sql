
-- ============================================================
-- schema.sql
-- ============================================================
-- ============================================================
-- KRISNA DIGITAL INVOICE â€” Database Schema (Supabase / PostgreSQL)
-- ============================================================

create extension if not exists "uuid-ossp";
create extension if not exists "pgcrypto";

-- PROFILES (admin)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  role text default 'admin',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- APP SETTINGS
create table if not exists public.app_settings (
  id uuid primary key default gen_random_uuid(),
  business_name text default 'KRISNA DIGITAL',
  business_address text default 'Jl. Pelabuhan, Ds. Pekutatan, Kec. Pekutatan, Jembrana-Bali.',
  business_phone text,
  business_email text,
  business_website text,
  business_description text,
  logo_url text,
  currency text default 'IDR',
  date_format text default 'DD-MM-YYYY',
  default_due_days integer default 7,
  default_paper_size text default 'A4',
  default_language text default 'id',
  invoice_prefix text default 'INV',
  number_padding integer default 4,
  tax_name text default 'PPN',
  pdf_logo_size integer default 56,
  pdf_font_size integer default 11,
  pdf_margin integer default 20,
  theme text default 'light',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- CUSTOMERS
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  company text,
  address text,
  phone text,
  email text,
  notes text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create index if not exists idx_customers_name on public.customers(name);

-- UNITS
create table if not exists public.units (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz default now()
);

-- PAYMENT METHODS
create table if not exists public.payment_methods (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  account_name text,
  account_number text,
  instructions text,
  qris_image_url text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- INVOICE COUNTERS
create table if not exists public.invoice_counters (
  id uuid primary key default gen_random_uuid(),
  prefix text default 'INV',
  current_number integer default 0,
  padding integer default 4,
  updated_at timestamptz default now()
);

-- INVOICES
create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_number text not null unique,
  invoice_date date not null,
  due_date date,
  customer_id uuid references public.customers(id) on delete set null,
  customer_name_snapshot text,
  customer_address_snapshot text,
  customer_phone_snapshot text,
  customer_email_snapshot text,
  subtotal numeric(18,2) default 0,
  discount_type text default 'none', -- none | percent | fixed
  discount_value numeric(18,2) default 0,
  discount_amount numeric(18,2) default 0,
  tax_type text default 'none', -- none | percent | fixed
  tax_name text default 'PPN',
  tax_value numeric(18,2) default 0,
  tax_amount numeric(18,2) default 0,
  grand_total numeric(18,2) default 0,
  notes text,
  payment_info_snapshot jsonb,
  paper_size text default 'A4',
  status text default 'Draft', -- Draft | Unpaid | Partial | Paid | Overdue | Cancelled
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create index if not exists idx_invoices_number on public.invoices(invoice_number);
create index if not exists idx_invoices_date on public.invoices(invoice_date);
create index if not exists idx_invoices_customer on public.invoices(customer_id);
create index if not exists idx_invoices_status on public.invoices(status);

-- INVOICE ITEMS
create table if not exists public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  item_name text not null,
  description text,
  unit_id uuid references public.units(id) on delete set null,
  unit_name_snapshot text,
  quantity numeric(18,4) default 1,
  unit_cost numeric(18,2) default 0,
  line_total numeric(18,2) default 0,
  sort_order integer default 0,
  created_at timestamptz default now()
);
create index if not exists idx_items_invoice on public.invoice_items(invoice_id);

-- PAYMENTS
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  payment_date date not null,
  amount numeric(18,2) not null,
  payment_method text,
  reference_number text,
  notes text,
  created_at timestamptz default now()
);
create index if not exists idx_payments_invoice on public.payments(invoice_id);
create index if not exists idx_payments_date on public.payments(payment_date);

-- updated_at trigger function
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_profiles_updated on public.profiles;
create trigger trg_profiles_updated before update on public.profiles for each row execute function public.set_updated_at();
drop trigger if exists trg_app_settings_updated on public.app_settings;
create trigger trg_app_settings_updated before update on public.app_settings for each row execute function public.set_updated_at();
drop trigger if exists trg_customers_updated on public.customers;
create trigger trg_customers_updated before update on public.customers for each row execute function public.set_updated_at();
drop trigger if exists trg_payment_methods_updated on public.payment_methods;
create trigger trg_payment_methods_updated before update on public.payment_methods for each row execute function public.set_updated_at();
drop trigger if exists trg_invoices_updated on public.invoices;
create trigger trg_invoices_updated before update on public.invoices for each row execute function public.set_updated_at();
drop trigger if exists trg_invoice_counters_updated on public.invoice_counters;
create trigger trg_invoice_counters_updated before update on public.invoice_counters for each row execute function public.set_updated_at();

-- ============================================================
-- functions.sql
-- ============================================================
-- ============================================================
-- KRISNA DIGITAL INVOICE â€” Database Functions
-- ============================================================

-- Pastikan profil admin otomatis ada setelah login pertama
create or replace function public.ensure_profile()
returns void
language plpgsql
security definer
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    auth.uid(),
    (select email from auth.users where id = auth.uid()),
    'Administrator',
    'admin'
  )
  on conflict (id) do nothing;
end;
$$;

-- Atomic invoice number generation
create or replace function public.generate_invoice_number()
returns text
language plpgsql
security definer
as $$
declare
  v_counter record;
  v_num integer;
  v_prefix text;
  v_padding integer;
  v_result text;
begin
  select * into v_counter from public.invoice_counters order by created_at asc limit 1 for update;
  if not found then
    insert into public.invoice_counters (prefix, current_number, padding) values ('INV', 0, 4)
    returning * into v_counter;
  end if;
  v_num := v_counter.current_number + 1;
  v_prefix := v_counter.prefix;
  v_padding := v_counter.padding;
  update public.invoice_counters set current_number = v_num, updated_at = now() where id = v_counter.id;
  v_result := v_prefix || lpad(v_num::text, v_padding, '0');
  return v_result;
end;
$$;

-- Recalculate invoice status based on payments and due date
create or replace function public.recalc_invoice_status(p_invoice_id uuid)
returns void
language plpgsql
security definer
as $$
declare
  v_grand numeric;
  v_paid numeric;
  v_due date;
  v_status text;
begin
  select grand_total, due_date into v_grand, v_due from public.invoices where id = p_invoice_id;
  select coalesce(sum(amount),0) into v_paid from public.payments where invoice_id = p_invoice_id;
  if v_grand is null then return; end if;
  if v_grand <= 0 then
    v_status := 'Draft';
  elsif v_paid >= v_grand then
    v_status := 'Paid';
  elsif v_paid > 0 then
    v_status := 'Partial';
  else
    if v_due is not null and v_due < current_date then
      v_status := 'Overdue';
    else
      v_status := 'Unpaid';
    end if;
  end if;
  -- don't override Cancelled
  update public.invoices set status = v_status, updated_at = now()
  where id = p_invoice_id and status <> 'Cancelled' and status <> 'Draft';
  -- if draft with payments, keep? keep draft if explicitly draft? We'll set status for non-draft
end;
$$;

-- Save invoice + items atomically
create or replace function public.save_invoice(p_invoice jsonb, p_items jsonb)
returns uuid
language plpgsql
security definer
as $$
declare
  v_id uuid;
  v_item jsonb;
  v_order integer := 0;
begin
  insert into public.invoices (
    invoice_number, invoice_date, due_date, customer_id,
    customer_name_snapshot, customer_address_snapshot, customer_phone_snapshot, customer_email_snapshot,
    subtotal, discount_type, discount_value, discount_amount,
    tax_type, tax_name, tax_value, tax_amount, grand_total,
    notes, payment_info_snapshot, paper_size, status
  ) values (
    coalesce(p_invoice->>'invoice_number', public.generate_invoice_number()),
    (p_invoice->>'invoice_date')::date,
    nullif(p_invoice->>'due_date','')::date,
    nullif(p_invoice->>'customer_id','')::uuid,
    p_invoice->>'customer_name_snapshot',
    p_invoice->>'customer_address_snapshot',
    p_invoice->>'customer_phone_snapshot',
    p_invoice->>'customer_email_snapshot',
    coalesce((p_invoice->>'subtotal')::numeric,0),
    coalesce(p_invoice->>'discount_type','none'),
    coalesce((p_invoice->>'discount_value')::numeric,0),
    coalesce((p_invoice->>'discount_amount')::numeric,0),
    coalesce(p_invoice->>'tax_type','none'),
    coalesce(p_invoice->>'tax_name','PPN'),
    coalesce((p_invoice->>'tax_value')::numeric,0),
    coalesce((p_invoice->>'tax_amount')::numeric,0),
    coalesce((p_invoice->>'grand_total')::numeric,0),
    p_invoice->>'notes',
    p_invoice->'payment_info_snapshot',
    coalesce(p_invoice->>'paper_size','A4'),
    coalesce(p_invoice->>'status','Draft')
  ) returning id into v_id;

  if p_items is not null then
    for v_item in select * from jsonb_array_elements(p_items) loop
      insert into public.invoice_items (
        invoice_id, item_name, description, unit_id, unit_name_snapshot,
        quantity, unit_cost, line_total, sort_order
      ) values (
        v_id,
        v_item->>'item_name',
        v_item->>'description',
        nullif(v_item->>'unit_id','')::uuid,
        v_item->>'unit_name_snapshot',
        coalesce((v_item->>'quantity')::numeric,1),
        coalesce((v_item->>'unit_cost')::numeric,0),
        coalesce((v_item->>'line_total')::numeric,0),
        coalesce((v_item->>'sort_order')::integer, v_order)
      );
      v_order := v_order + 1;
    end loop;
  end if;

  return v_id;
end;
$$;

-- Update invoice + items atomically
create or replace function public.update_invoice(p_id uuid, p_invoice jsonb, p_items jsonb)
returns uuid
language plpgsql
security definer
as $$
declare
  v_item jsonb;
  v_order integer := 0;
begin
  update public.invoices set
    invoice_date = (p_invoice->>'invoice_date')::date,
    due_date = nullif(p_invoice->>'due_date','')::date,
    customer_id = nullif(p_invoice->>'customer_id','')::uuid,
    customer_name_snapshot = p_invoice->>'customer_name_snapshot',
    customer_address_snapshot = p_invoice->>'customer_address_snapshot',
    customer_phone_snapshot = p_invoice->>'customer_phone_snapshot',
    customer_email_snapshot = p_invoice->>'customer_email_snapshot',
    subtotal = coalesce((p_invoice->>'subtotal')::numeric,0),
    discount_type = coalesce(p_invoice->>'discount_type','none'),
    discount_value = coalesce((p_invoice->>'discount_value')::numeric,0),
    discount_amount = coalesce((p_invoice->>'discount_amount')::numeric,0),
    tax_type = coalesce(p_invoice->>'tax_type','none'),
    tax_name = coalesce(p_invoice->>'tax_name','PPN'),
    tax_value = coalesce((p_invoice->>'tax_value')::numeric,0),
    tax_amount = coalesce((p_invoice->>'tax_amount')::numeric,0),
    grand_total = coalesce((p_invoice->>'grand_total')::numeric,0),
    notes = p_invoice->>'notes',
    payment_info_snapshot = p_invoice->'payment_info_snapshot',
    paper_size = coalesce(p_invoice->>'paper_size','A4'),
    status = coalesce(p_invoice->>'status', status),
    updated_at = now()
  where id = p_id;

  -- replace items
  delete from public.invoice_items where invoice_id = p_id;
  if p_items is not null then
    for v_item in select * from jsonb_array_elements(p_items) loop
      insert into public.invoice_items (
        invoice_id, item_name, description, unit_id, unit_name_snapshot,
        quantity, unit_cost, line_total, sort_order
      ) values (
        p_id,
        v_item->>'item_name',
        v_item->>'description',
        nullif(v_item->>'unit_id','')::uuid,
        v_item->>'unit_name_snapshot',
        coalesce((v_item->>'quantity')::numeric,1),
        coalesce((v_item->>'unit_cost')::numeric,0),
        coalesce((v_item->>'line_total')::numeric,0),
        coalesce((v_item->>'sort_order')::integer, v_order)
      );
      v_order := v_order + 1;
    end loop;
  end if;

  return p_id;
end;
$$;

-- Trigger to recalc status on payment changes
create or replace function public.trg_payment_change()
returns trigger
language plpgsql
security definer
as $$
begin
  if (tg_op = 'DELETE') then
    perform public.recalc_invoice_status(old.invoice_id);
    return old;
  else
    perform public.recalc_invoice_status(new.invoice_id);
    return new;
  end if;
end;
$$;

drop trigger if exists trg_payments_recalc on public.payments;
create trigger trg_payments_recalc
after insert or update or delete on public.payments
for each row execute function public.trg_payment_change();

-- ============================================================
-- policies.sql
-- ============================================================
-- ============================================================
-- KRISNA DIGITAL INVOICE â€” RLS Policies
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

-- ============================================================
-- seed.sql
-- ============================================================
-- ============================================================
-- KRISNA DIGITAL INVOICE â€” Seed Data
-- ============================================================
-- Jalankan setelah membuat user admin di Supabase Auth.
-- Ganti UUID_ADMIN dengan id user dari auth.users.

-- Default units
insert into public.units (name) values
('pcs'),('lembar'),('meter'),('cm'),('mÂ²'),('paket'),('set'),('box'),('rim'),('buku'),('roll'),('jam'),('unit')
on conflict (name) do nothing;

-- Default invoice counter
insert into public.invoice_counters (prefix, current_number, padding)
select 'INV', 0, 4 where not exists (select 1 from public.invoice_counters);

-- Default app settings
insert into public.app_settings (business_name, business_address)
select 'KRISNA DIGITAL', 'Jl. Pelabuhan, Ds. Pekutatan, Kec. Pekutatan, Jembrana-Bali.'
where not exists (select 1 from public.app_settings);

-- Admin profile (ganti UUID_ADMIN)
-- insert into public.profiles (id, email, full_name, role)
-- values ('UUID_ADMIN', 'admin@krisnadigital.com', 'Administrator', 'admin')
-- on conflict (id) do nothing;


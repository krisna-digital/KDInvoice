-- ============================================================
-- KRISNA DIGITAL INVOICE — Database Schema (Supabase / PostgreSQL)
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
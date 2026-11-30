-- ============================================================
-- KRISNA DIGITAL INVOICE — Seed Data
-- ============================================================
-- Jalankan setelah membuat user admin di Supabase Auth.
-- Ganti UUID_ADMIN dengan id user dari auth.users.

-- Default units
insert into public.units (name) values
('pcs'),('lembar'),('meter'),('cm'),('m²'),('paket'),('set'),('box'),('rim'),('buku'),('roll'),('jam'),('unit')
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
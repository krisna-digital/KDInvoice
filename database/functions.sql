-- ============================================================
-- KRISNA DIGITAL INVOICE — Database Functions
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
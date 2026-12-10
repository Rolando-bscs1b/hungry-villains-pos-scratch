-- Hungry Villains POS Dev — initial schema. Apply only to the new development project.
begin;
create schema if not exists pos_private;
revoke all on schema pos_private from public;
grant usage on schema pos_private to authenticated;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (length(trim(display_name)) between 1 and 120),
  role text not null check (role in ('admin','cashier')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated, public;
grant select on public.profiles to authenticated;
drop policy if exists "Users can read their own profile" on public.profiles;
create policy profile_self on public.profiles for select to authenticated using (id = (select auth.uid()));

create function pos_private.staff_role() returns text language sql stable security invoker set search_path = '' as $$
  select p.role from public.profiles p where p.id=(select auth.uid()) and p.is_active;
$$;
revoke all on function pos_private.staff_role() from public, anon;
grant execute on function pos_private.staff_role() to authenticated;

create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 120),
  category text not null check (length(trim(category)) between 1 and 80),
  variant text not null default '' check (length(variant)<=60),
  price_minor integer not null check (price_minor between 0 and 10000000),
  price_quote uuid not null,
  stock integer not null default 0,
  low_stock integer not null default 5 check (low_stock between 0 and 1000000),
  active boolean not null default true,
  updated_at timestamptz not null default now()
);
create unique index products_menu_variant_unique on public.products(lower(name), lower(variant));
create table pos_private.price_versions (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id),
  amount integer not null check (amount between 0 and 10000000),
  issued_at timestamptz not null default now(),
  retired_at timestamptz
);
alter table pos_private.price_versions enable row level security;
create index price_versions_product_idx on pos_private.price_versions(product_id);

create table public.sales (
  id uuid primary key default gen_random_uuid(),
  receipt_number bigint generated always as identity unique,
  client_id uuid not null unique,
  cashier_id uuid not null,
  cashier_name text not null,
  recorded_at timestamptz not null default now(),
  client_reported_at timestamptz,
  offline boolean not null default false,
  subtotal_minor bigint not null check (subtotal_minor>=0),
  discount_percent integer not null check (discount_percent between 0 and 100),
  discount_minor bigint not null check (discount_minor>=0),
  total_minor bigint not null check (total_minor=subtotal_minor-discount_minor and total_minor>=0),
  payment_method text not null check (payment_method in ('cash','gcash','maya','card')),
  paid_minor bigint not null check (paid_minor>=total_minor),
  change_minor bigint not null check (change_minor=paid_minor-total_minor),
  flags text[] not null default '{}',
  review_status text not null default 'clear' check (review_status in ('clear','pending','approved')),
  reviewed_at timestamptz,
  reviewed_by uuid,
  review_note text
);
create index sales_cashier_idx on public.sales(cashier_id, recorded_at desc);
create index sales_date_idx on public.sales(recorded_at desc);
create table public.sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales(id),
  product_id uuid not null references public.products(id),
  product_name text not null,
  variant text not null default '',
  quantity integer not null check (quantity between 1 and 999),
  unit_price_minor integer not null check (unit_price_minor>=0),
  line_total_minor bigint not null check (line_total_minor=unit_price_minor::bigint*quantity),
  unique(sale_id,product_id)
);
create index sale_items_product_idx on public.sale_items(product_id);
create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id),
  sale_id uuid references public.sales(id),
  delta integer not null,
  stock_after integer not null,
  reason text not null,
  actor_id uuid not null,
  created_at timestamptz not null default now()
);
create index stock_movements_product_idx on public.stock_movements(product_id,created_at desc);
create index stock_movements_sale_idx on public.stock_movements(sale_id);
create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null,
  action text not null,
  entity_id uuid,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index audit_log_at_idx on public.audit_log(created_at desc);

alter table public.products enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.stock_movements enable row level security;
alter table public.audit_log enable row level security;
revoke all on public.products,public.sales,public.sale_items,public.stock_movements,public.audit_log from public, anon, authenticated;
grant select on public.products,public.sales,public.sale_items,public.stock_movements,public.audit_log to authenticated;
create policy read_products on public.products for select to authenticated using (
  (select pos_private.staff_role())='admin' or ((select pos_private.staff_role())='cashier' and active)
);
create policy read_sales on public.sales for select to authenticated using (
  (select pos_private.staff_role())='admin' or ((select pos_private.staff_role())='cashier' and cashier_id=(select auth.uid()))
);
create policy read_sale_items on public.sale_items for select to authenticated using (
  exists(select 1 from public.sales s where s.id=sale_id)
);
create policy read_stock_movements on public.stock_movements for select to authenticated using ((select pos_private.staff_role())='admin');
create policy read_audit on public.audit_log for select to authenticated using ((select pos_private.staff_role())='admin');

-- The exposed RPC wrappers run with the caller's permissions. The actual transactional
-- operations live in a non-exposed schema, with fixed search paths and role checks.
create function pos_private.save_product(p_id uuid,p_name text,p_category text,p_variant text,p_price integer,p_stock integer,p_low_stock integer,p_active boolean,p_expected_updated_at timestamptz)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_id uuid; v_old public.products%rowtype; v_quote uuid; v_delta integer;
begin
  if v_user is null or not exists(select 1 from public.profiles where id=v_user and role='admin' and is_active) then raise exception 'Admin permission required' using errcode='42501'; end if;
  if coalesce(length(trim(p_name)),0) not between 1 and 120 or coalesce(length(trim(p_category)),0) not between 1 and 80 or length(coalesce(p_variant,''))>60 or p_price is null or p_price not between 0 and 10000000 or p_stock is null or p_stock not between 0 and 1000000 or p_low_stock is null or p_low_stock not between 0 and 1000000 or p_active is null then raise exception 'Invalid product fields'; end if;
  if p_id is null then
    v_id:=gen_random_uuid(); v_quote:=gen_random_uuid(); v_delta:=p_stock;
    insert into public.products(id,name,category,variant,price_minor,price_quote,stock,low_stock,active) values(v_id,trim(p_name),trim(p_category),trim(coalesce(p_variant,'')),p_price,v_quote,p_stock,p_low_stock,p_active);
    insert into pos_private.price_versions(id,product_id,amount) values(v_quote,v_id,p_price);
  else
    select * into v_old from public.products where id=p_id for update;
    if not found then raise exception 'Product not found'; end if;
    if p_expected_updated_at is distinct from v_old.updated_at then raise exception 'Inventory changed recently. Refresh and enter the confirmed stock count.'; end if;
    v_id:=p_id; v_quote:=v_old.price_quote; v_delta:=p_stock-v_old.stock;
    if p_price<>v_old.price_minor then
      update pos_private.price_versions set retired_at=now() where id=v_quote;
      v_quote:=gen_random_uuid();
      insert into pos_private.price_versions(id,product_id,amount) values(v_quote,v_id,p_price);
    end if;
    update public.products set name=trim(p_name),category=trim(p_category),variant=trim(coalesce(p_variant,'')),price_minor=p_price,price_quote=v_quote,stock=p_stock,low_stock=p_low_stock,active=p_active,updated_at=now() where id=v_id;
  end if;
  if v_delta<>0 then insert into public.stock_movements(product_id,delta,stock_after,reason,actor_id) values(v_id,v_delta,p_stock,'inventory count',v_user); end if;
  insert into public.audit_log(actor_id,action,entity_id,details) values(v_user,case when p_id is null then 'product_created' else 'product_updated' end,v_id,jsonb_build_object('price_minor',p_price,'stock',p_stock,'active',p_active));
  return v_id;
end; $$;

create function public.save_product(p_id uuid,p_name text,p_category text,p_variant text,p_price integer,p_stock integer,p_low_stock integer,p_active boolean,p_expected_updated_at timestamptz)
returns uuid language sql security invoker set search_path='' as $$
  select pos_private.save_product(p_id,p_name,p_category,p_variant,p_price,p_stock,p_low_stock,p_active,p_expected_updated_at);
$$;
revoke all on function pos_private.save_product(uuid,text,text,text,integer,integer,integer,boolean,timestamptz) from public,anon;
revoke all on function public.save_product(uuid,text,text,text,integer,integer,integer,boolean,timestamptz) from public,anon;
grant execute on function pos_private.save_product(uuid,text,text,text,integer,integer,integer,boolean,timestamptz) to authenticated;
grant execute on function public.save_product(uuid,text,text,text,integer,integer,integer,boolean,timestamptz) to authenticated;

create function pos_private.checkout_sale(p_client_id uuid,p_lines jsonb,p_discount integer,p_payment text,p_paid bigint,p_offline boolean,p_reported_at timestamptz)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_profile public.profiles%rowtype; v_existing public.sales%rowtype; v_product public.products%rowtype; v_price pos_private.price_versions%rowtype; v_line record; v_id uuid:=gen_random_uuid(); v_qty integer; v_rows jsonb:='[]'; v_subtotal bigint:=0; v_discount bigint; v_total bigint; v_flags text[]:='{}'; v_status text; v_count integer; v_sale public.sales%rowtype;
begin
  select * into v_profile from public.profiles where id=auth.uid() and is_active;
  if not found then raise exception 'Active staff account required' using errcode='42501'; end if;
  if p_client_id is null or p_lines is null or jsonb_typeof(p_lines)<>'array' then raise exception 'Invalid order'; end if;
  v_count:=jsonb_array_length(p_lines);
  if v_count not between 1 and 100 or p_discount is null or p_discount not between 0 and 100 or (v_profile.role='cashier' and p_discount>20) or p_payment is null or p_payment not in ('cash','gcash','maya','card') or p_paid is null or p_paid<0 or p_offline is null then raise exception 'Invalid payment or discount'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_client_id::text,0));
  select * into v_existing from public.sales where client_id=p_client_id;
  if found then
    if v_existing.cashier_id<>v_profile.id then raise exception 'Order belongs to another user' using errcode='42501'; end if;
    return jsonb_build_object('id',v_existing.id,'receipt_number',v_existing.receipt_number,'total_minor',v_existing.total_minor,'review_status',v_existing.review_status,'flags',v_existing.flags);
  end if;
  if (select count(distinct item->>'product_id') from jsonb_array_elements(p_lines) item)<>v_count then raise exception 'Invalid or duplicate product lines'; end if;
  -- Stable lock order avoids deadlocks. Prices are immutable server records, not client values.
  for v_line in select * from jsonb_to_recordset(p_lines) as x(product_id uuid,price_quote uuid,quantity integer) order by product_id loop
    v_qty:=v_line.quantity;
    if v_qty is null or v_qty not between 1 and 999 or v_line.price_quote is null then raise exception 'Invalid quantity or quote'; end if;
    select * into v_product from public.products where id=v_line.product_id for update;
    if not found then raise exception 'Unknown product'; end if;
    select * into v_price from pos_private.price_versions where id=v_line.price_quote and product_id=v_product.id;
    if not found then raise exception 'Unknown price quote'; end if;
    if v_price.id<>v_product.price_quote then
      if not ('price_changed'=any(v_flags)) then v_flags:=array_append(v_flags,'price_changed'); end if;
      if v_price.retired_at is null or v_price.retired_at < now()-interval '72 hours' then
        if not ('stale_quote'=any(v_flags)) then v_flags:=array_append(v_flags,'stale_quote'); end if;
      end if;
    end if;
    if not v_product.active and not ('inactive_product'=any(v_flags)) then v_flags:=array_append(v_flags,'inactive_product'); end if;
    if v_product.stock<v_qty and not ('stock_shortage'=any(v_flags)) then v_flags:=array_append(v_flags,'stock_shortage'); end if;
    v_subtotal:=v_subtotal+v_price.amount::bigint*v_qty;
    v_rows:=v_rows||jsonb_build_array(jsonb_build_object('product_id',v_product.id,'name',v_product.name,'variant',v_product.variant,'quantity',v_qty,'price',v_price.amount));
  end loop;
  v_discount:=(v_subtotal*p_discount+50)/100; v_total:=v_subtotal-v_discount;
  if p_paid<v_total or (p_payment<>'cash' and p_paid<>v_total) then raise exception 'Payment amount does not match the order'; end if;
  if p_reported_at is not null and (p_reported_at>now()+interval '5 minutes' or p_reported_at<now()-interval '72 hours') then v_flags:=array_append(v_flags,'reported_time_outside_window'); end if;
  v_status:=case when cardinality(v_flags)>0 then 'pending' else 'clear' end;
  insert into public.sales(id,client_id,cashier_id,cashier_name,client_reported_at,offline,subtotal_minor,discount_percent,discount_minor,total_minor,payment_method,paid_minor,change_minor,flags,review_status)
    values(v_id,p_client_id,v_profile.id,v_profile.display_name,p_reported_at,p_offline,v_subtotal,p_discount,v_discount,v_total,p_payment,p_paid,p_paid-v_total,v_flags,v_status) returning * into v_sale;
  for v_line in select * from jsonb_to_recordset(v_rows) as x(product_id uuid,name text,variant text,quantity integer,price integer) loop
    insert into public.sale_items(sale_id,product_id,product_name,variant,quantity,unit_price_minor,line_total_minor) values(v_id,v_line.product_id,v_line.name,v_line.variant,v_line.quantity,v_line.price,v_line.price::bigint*v_line.quantity);
    update public.products set stock=stock-v_line.quantity,updated_at=now() where id=v_line.product_id returning stock into v_qty;
    insert into public.stock_movements(product_id,sale_id,delta,stock_after,reason,actor_id) values(v_line.product_id,v_id,-v_line.quantity,v_qty,'sale',v_profile.id);
  end loop;
  insert into public.audit_log(actor_id,action,entity_id,details) values(v_profile.id,'sale_recorded',v_id,jsonb_build_object('flags',v_flags,'total_minor',v_total,'offline',p_offline));
  return jsonb_build_object('id',v_id,'receipt_number',v_sale.receipt_number,'total_minor',v_total,'review_status',v_status,'flags',v_flags);
end; $$;
create function public.checkout_sale(p_client_id uuid,p_lines jsonb,p_discount integer,p_payment text,p_paid bigint,p_offline boolean,p_reported_at timestamptz)
returns jsonb language sql security invoker set search_path='' as $$
  select pos_private.checkout_sale(p_client_id,p_lines,p_discount,p_payment,p_paid,p_offline,p_reported_at);
$$;
revoke all on function pos_private.checkout_sale(uuid,jsonb,integer,text,bigint,boolean,timestamptz) from public,anon;
revoke all on function public.checkout_sale(uuid,jsonb,integer,text,bigint,boolean,timestamptz) from public,anon;
grant execute on function pos_private.checkout_sale(uuid,jsonb,integer,text,bigint,boolean,timestamptz) to authenticated;
grant execute on function public.checkout_sale(uuid,jsonb,integer,text,bigint,boolean,timestamptz) to authenticated;

create function pos_private.review_sale(p_id uuid,p_note text) returns void language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid();
begin
  if v_user is null or not exists(select 1 from public.profiles where id=v_user and role='admin' and is_active) then raise exception 'Admin permission required' using errcode='42501'; end if;
  if coalesce(length(trim(p_note)),0) not between 1 and 500 then raise exception 'Review reason is required'; end if;
  update public.sales set review_status='approved',reviewed_at=now(),reviewed_by=v_user,review_note=trim(p_note) where id=p_id and review_status='pending';
  if not found then raise exception 'Sale is not awaiting review'; end if;
  insert into public.audit_log(actor_id,action,entity_id,details) values(v_user,'sale_review_approved',p_id,jsonb_build_object('note',trim(p_note)));
end; $$;
create function public.review_sale(p_id uuid,p_note text) returns void language sql security invoker set search_path='' as $$
  select pos_private.review_sale(p_id,p_note);
$$;
revoke all on function pos_private.review_sale(uuid,text) from public,anon;
revoke all on function public.review_sale(uuid,text) from public,anon;
grant execute on function pos_private.review_sale(uuid,text) to authenticated;
grant execute on function public.review_sale(uuid,text) to authenticated;

create function pos_private.list_staff() returns table (id uuid,display_name text,role text,is_active boolean) language plpgsql security definer set search_path='' as $$
begin
  if not exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin' and p.is_active) then raise exception 'Admin permission required' using errcode='42501'; end if;
  return query select p.id,p.display_name,p.role,p.is_active from public.profiles p order by p.display_name;
end; $$;
create function public.list_staff() returns table (id uuid,display_name text,role text,is_active boolean) language sql security invoker set search_path='' as $$ select * from pos_private.list_staff(); $$;
revoke all on function pos_private.list_staff() from public,anon;
revoke all on function public.list_staff() from public,anon;
grant execute on function pos_private.list_staff() to authenticated;
grant execute on function public.list_staff() to authenticated;

create function pos_private.save_staff(p_id uuid,p_name text,p_role text,p_active boolean) returns void language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=auth.uid();
begin
  if v_actor is null or not exists(select 1 from public.profiles p where p.id=v_actor and p.role='admin' and p.is_active) then raise exception 'Admin permission required' using errcode='42501'; end if;
  if p_id is null or p_id=v_actor or coalesce(length(trim(p_name)),0) not between 1 and 120 or p_role is null or p_role not in ('admin','cashier') or p_active is null then raise exception 'Invalid staff data; you cannot change your own account'; end if;
  if not exists(select 1 from auth.users u where u.id=p_id) then raise exception 'Create the Auth user in Supabase first'; end if;
  insert into public.profiles(id,display_name,role,is_active) values(p_id,trim(p_name),p_role,p_active) on conflict(id) do update set display_name=excluded.display_name,role=excluded.role,is_active=excluded.is_active;
  insert into public.audit_log(actor_id,action,entity_id,details) values(v_actor,'staff_updated',p_id,jsonb_build_object('role',p_role,'active',p_active));
end; $$;
create function public.save_staff(p_id uuid,p_name text,p_role text,p_active boolean) returns void language sql security invoker set search_path='' as $$ select pos_private.save_staff(p_id,p_name,p_role,p_active); $$;
revoke all on function pos_private.save_staff(uuid,text,text,boolean) from public,anon;
revoke all on function public.save_staff(uuid,text,text,boolean) from public,anon;
grant execute on function pos_private.save_staff(uuid,text,text,boolean) to authenticated;
grant execute on function public.save_staff(uuid,text,text,boolean) to authenticated;
commit;

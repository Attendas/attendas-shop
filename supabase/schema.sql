-- Attendas store schema
-- Products, orders, admin-only writes, guest checkout RPC and product image storage.

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false);
$$;

grant execute on function public.is_admin() to anon, authenticated;

-- ---------------------------------------------------------------- products
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  code text,
  name text not null,
  category text not null default 'Home',
  price integer not null check (price >= 0),
  compare_at integer check (compare_at is null or compare_at >= 0),
  image text not null default 'assets/img/tote.svg',
  tile text not null default '#58DCFF',
  tag text,
  is_new boolean not null default false,
  blurb text not null default '',
  description text not null default '',
  details jsonb not null default '[]'::jsonb,
  care text not null default '',
  variant_label text not null default 'Option',
  variant_options jsonb not null default '["Default"]'::jsonb,
  stock integer not null default 0 check (stock >= 0),
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.products enable row level security;

drop policy if exists "Products are public" on public.products;
create policy "Products are public"
  on public.products for select
  using (active = true or public.is_admin());

drop policy if exists "Admins manage products" on public.products;
create policy "Admins manage products"
  on public.products for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;

-- ------------------------------------------------------------------ orders
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_no text not null unique,
  user_id uuid references auth.users(id) on delete set null,
  email text not null,
  customer_name text,
  phone text,
  address text,
  city text,
  postal text,
  shipping_method text not null default 'standard',
  payment_method text not null default 'cod',
  subtotal integer not null check (subtotal >= 0),
  shipping integer not null check (shipping >= 0),
  total integer not null check (total >= 0),
  status text not null default 'new' check (status in ('new', 'packed', 'shipped', 'delivered', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.orders enable row level security;

drop policy if exists "Admins read orders" on public.orders;
create policy "Admins read orders"
  on public.orders for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Admins update orders" on public.orders;
create policy "Admins update orders"
  on public.orders for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Users read own orders" on public.orders;
create policy "Users read own orders"
  on public.orders for select
  to authenticated
  using (user_id = auth.uid());

grant select, update on public.orders to authenticated;

-- ------------------------------------------------------------- order items
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_slug text,
  name text not null,
  variant text,
  qty integer not null check (qty > 0),
  price integer not null check (price >= 0),
  created_at timestamptz not null default now()
);

create index if not exists order_items_order_id_idx on public.order_items (order_id);
create index if not exists orders_created_at_idx on public.orders (created_at desc);

alter table public.order_items enable row level security;

drop policy if exists "Admins read order items" on public.order_items;
create policy "Admins read order items"
  on public.order_items for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Users read own order items" on public.order_items;
create policy "Users read own order items"
  on public.order_items for select
  to authenticated
  using (exists (
    select 1 from public.orders o
    where o.id = order_id and o.user_id = auth.uid()
  ));

grant select on public.order_items to authenticated;

-- ------------------------------------------------------------ updated_at
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists products_touch on public.products;
create trigger products_touch before update on public.products
  for each row execute function public.touch_updated_at();

drop trigger if exists orders_touch on public.orders;
create trigger orders_touch before update on public.orders
  for each row execute function public.touch_updated_at();

-- ------------------------------------------------------- checkout RPC
create or replace function public.place_order(
  p_email text,
  p_customer_name text,
  p_phone text,
  p_address text,
  p_city text,
  p_postal text,
  p_shipping_method text,
  p_payment_method text,
  p_items jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order_id uuid;
  v_order_no text;
  v_subtotal integer := 0;
  v_shipping integer := 0;
  v_total integer := 0;
  v_item jsonb;
  v_product public.products%rowtype;
  v_qty integer;
  v_variant text;
  v_shipping_method text := coalesce(nullif(trim(p_shipping_method), ''), 'standard');
  v_payment_method text := coalesce(nullif(trim(p_payment_method), ''), 'cod');
  v_email text := lower(trim(coalesce(p_email, '')));
begin
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Enter a valid email address.';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Your bag is empty.';
  end if;

  if v_shipping_method not in ('standard', 'express') then
    raise exception 'Choose a valid delivery method.';
  end if;

  if v_payment_method not in ('cod', 'card') then
    raise exception 'Choose a valid payment method.';
  end if;

  -- Lock and validate every product before writing anything.
  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := coalesce((v_item ->> 'qty')::int, 0);
    if v_qty < 1 or v_qty > 99 then
      raise exception 'Invalid quantity in your bag.';
    end if;

    select * into v_product
    from public.products
    where slug = (v_item ->> 'slug') and active = true
    for update;

    if not found then
      raise exception 'One of the items in your bag is no longer available.';
    end if;

    if v_product.stock < v_qty then
      raise exception 'Only % left of %.', v_product.stock, v_product.name;
    end if;

    v_subtotal := v_subtotal + (v_product.price * v_qty);
  end loop;

  if v_shipping_method = 'express' then
    v_shipping := 650;
  elsif v_subtotal >= 6000 then
    v_shipping := 0;
  else
    v_shipping := 350;
  end if;

  v_total := v_subtotal + v_shipping;
  v_order_no := 'AT-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));

  insert into public.orders (
    order_no, user_id, email, customer_name, phone, address, city, postal,
    shipping_method, payment_method, subtotal, shipping, total
  ) values (
    v_order_no, auth.uid(), v_email,
    left(nullif(trim(coalesce(p_customer_name, '')), ''), 160),
    left(nullif(trim(coalesce(p_phone, '')), ''), 60),
    left(nullif(trim(coalesce(p_address, '')), ''), 240),
    left(nullif(trim(coalesce(p_city, '')), ''), 120),
    left(nullif(trim(coalesce(p_postal, '')), ''), 30),
    v_shipping_method, v_payment_method, v_subtotal, v_shipping, v_total
  ) returning id into v_order_id;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := coalesce((v_item ->> 'qty')::int, 0);
    v_variant := nullif(trim(coalesce(v_item ->> 'variant', '')), '');

    select * into v_product from public.products where slug = (v_item ->> 'slug');

    insert into public.order_items (order_id, product_slug, name, variant, qty, price)
    values (v_order_id, v_product.slug, v_product.name, v_variant, v_qty, v_product.price);

    update public.products set stock = stock - v_qty where id = v_product.id;
  end loop;

  return jsonb_build_object(
    'order_id', v_order_id,
    'order_no', v_order_no,
    'subtotal', v_subtotal,
    'shipping', v_shipping,
    'total', v_total
  );
end;
$$;

grant execute on function public.place_order(text, text, text, text, text, text, text, text, jsonb) to anon, authenticated;

-- ----------------------------------------------------------- product images
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-images', 'product-images', true, 5242880,
  array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml', 'image/gif']
)
on conflict (id) do update
set public = true,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Product images are public" on storage.objects;
create policy "Product images are public"
  on storage.objects for select
  using (bucket_id = 'product-images');

drop policy if exists "Admins upload product images" on storage.objects;
create policy "Admins upload product images"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "Admins update product images" on storage.objects;
create policy "Admins update product images"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'product-images' and public.is_admin())
  with check (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "Admins delete product images" on storage.objects;
create policy "Admins delete product images"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'product-images' and public.is_admin());
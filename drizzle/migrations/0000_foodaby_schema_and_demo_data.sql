create type public.app_role as enum ('customer', 'restaurant', 'driver', 'admin');
create type public.order_status as enum ('pending', 'accepted', 'preparing', 'ready', 'out_for_delivery', 'delivered', 'cancelled');

-- roles
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "Users read their own roles" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

-- profiles
create table public.profiles (
  id uuid primary key,
  full_name text not null default '',
  phone text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "Users read their own profile" on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy "Users update their own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- accounts come from Lovable Auth, so there is no sign-up trigger: each account picks its role once
create or replace function public.choose_role(p_role public.app_role, p_full_name text default '')
returns public.app_role language plpgsql security definer set search_path = public as $$
declare
  _uid uuid := auth.uid();
  _existing public.app_role;
begin
  if _uid is null then raise exception 'Sign in first'; end if;
  if p_role is null or p_role not in ('customer', 'restaurant', 'driver') then
    raise exception 'Choose customer, restaurant or driver';
  end if;
  perform pg_advisory_xact_lock(hashtext(_uid::text));
  insert into public.profiles (id, full_name)
  values (_uid, left(btrim(coalesce(p_full_name, '')), 120))
  on conflict (id) do nothing;
  select role into _existing from public.user_roles where user_id = _uid order by role limit 1;
  if found then return _existing; end if;
  insert into public.user_roles (user_id, role) values (_uid, p_role);
  return p_role;
end;
$$;
revoke execute on function public.choose_role(public.app_role, text) from public, anon;
grant execute on function public.choose_role(public.app_role, text) to authenticated;

-- restaurants
create table public.restaurants (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid,
  name text not null check (char_length(name) between 1 and 120),
  description text not null default '' check (char_length(description) <= 600),
  cuisine text not null default 'Other' check (char_length(cuisine) between 1 and 40),
  address text not null default '' check (char_length(address) <= 200),
  image_url text,
  delivery_fee_cents integer not null default 299 check (delivery_fee_cents between 0 and 5000),
  prep_minutes integer not null default 30 check (prep_minutes between 5 and 180),
  is_open boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index restaurants_owner_id_idx on public.restaurants (owner_id);
create index restaurants_name_idx on public.restaurants (name, id);
grant select on public.restaurants to anon;
grant select, insert, update, delete on public.restaurants to authenticated;
grant all on public.restaurants to service_role;
alter table public.restaurants enable row level security;
create policy "Visitors browse restaurants" on public.restaurants for select to anon using (true);
create policy "Signed-in users browse restaurants" on public.restaurants for select to authenticated using (true);
create policy "Restaurant accounts create their restaurant" on public.restaurants for insert to authenticated
  with check (owner_id = (select auth.uid()) and (select public.has_role((select auth.uid()), 'restaurant')));
create policy "Owners update their restaurant" on public.restaurants for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "Owners delete their restaurant" on public.restaurants for delete to authenticated
  using (owner_id = (select auth.uid()));

-- menu items
create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  description text not null default '' check (char_length(description) <= 400),
  category text not null default 'Mains' check (char_length(category) between 1 and 40),
  price_cents integer not null check (price_cents between 1 and 100000),
  is_available boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index menu_items_restaurant_id_idx on public.menu_items (restaurant_id, category, name);
grant select on public.menu_items to anon;
grant select, insert, update, delete on public.menu_items to authenticated;
grant all on public.menu_items to service_role;
alter table public.menu_items enable row level security;
create policy "Visitors browse menus" on public.menu_items for select to anon using (true);
create policy "Signed-in users browse menus" on public.menu_items for select to authenticated using (true);
create policy "Owners add menu items" on public.menu_items for insert to authenticated
  with check (restaurant_id in (select id from public.restaurants where owner_id = (select auth.uid())));
create policy "Owners update menu items" on public.menu_items for update to authenticated
  using (restaurant_id in (select id from public.restaurants where owner_id = (select auth.uid())))
  with check (restaurant_id in (select id from public.restaurants where owner_id = (select auth.uid())));
create policy "Owners delete menu items" on public.menu_items for delete to authenticated
  using (restaurant_id in (select id from public.restaurants where owner_id = (select auth.uid())));

-- orders
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null,
  restaurant_id uuid not null references public.restaurants(id) on delete restrict,
  status public.order_status not null default 'pending',
  subtotal_cents integer not null,
  delivery_fee_cents integer not null,
  total_cents integer not null,
  customer_name text not null,
  customer_phone text not null,
  delivery_address text not null,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_customer_idx on public.orders (customer_id, created_at desc);
create index orders_restaurant_idx on public.orders (restaurant_id, created_at desc);
grant select on public.orders to authenticated;
grant all on public.orders to service_role;
alter table public.orders enable row level security;
create policy "Customers and restaurants read their orders" on public.orders for select to authenticated
  using (
    customer_id = (select auth.uid())
    or restaurant_id in (select id from public.restaurants where owner_id = (select auth.uid()))
  );

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  menu_item_id uuid references public.menu_items(id) on delete set null,
  name text not null,
  unit_price_cents integer not null,
  quantity integer not null check (quantity between 1 and 20)
);
create index order_items_order_id_idx on public.order_items (order_id);
create index order_items_menu_item_id_idx on public.order_items (menu_item_id);
grant select on public.order_items to authenticated;
grant all on public.order_items to service_role;
alter table public.order_items enable row level security;
create policy "Customers and restaurants read their order lines" on public.order_items for select to authenticated
  using (
    order_id in (
      select id from public.orders
      where customer_id = (select auth.uid())
         or restaurant_id in (select id from public.restaurants where owner_id = (select auth.uid()))
    )
  );

-- updated_at
create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin new.updated_at := now(); return new; end; $$;
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();
create trigger restaurants_touch before update on public.restaurants for each row execute function public.touch_updated_at();
create trigger menu_items_touch before update on public.menu_items for each row execute function public.touch_updated_at();
create trigger orders_touch before update on public.orders for each row execute function public.touch_updated_at();

-- place an order: prices come from the menu, never from the caller
create or replace function public.place_order(
  p_restaurant_id uuid, p_items jsonb, p_customer_name text, p_customer_phone text,
  p_delivery_address text, p_notes text default ''
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  _uid uuid := auth.uid();
  _restaurant public.restaurants%rowtype;
  _order_id uuid;
  _subtotal integer;
  _lines integer;
  _matched integer;
begin
  if _uid is null then raise exception 'Sign in to place an order'; end if;
  if not public.has_role(_uid, 'customer') then raise exception 'Only customer accounts can place orders'; end if;
  if char_length(btrim(coalesce(p_customer_name, ''))) not between 1 and 120 then raise exception 'Enter your name'; end if;
  if char_length(btrim(coalesce(p_customer_phone, ''))) not between 5 and 30 then raise exception 'Enter a valid phone number'; end if;
  if char_length(btrim(coalesce(p_delivery_address, ''))) not between 5 and 300 then raise exception 'Enter a delivery address'; end if;
  if char_length(coalesce(p_notes, '')) > 500 then raise exception 'Notes are too long'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' then raise exception 'Your cart is empty'; end if;

  select * into _restaurant from public.restaurants where id = p_restaurant_id;
  if not found then raise exception 'Restaurant not found'; end if;
  if not _restaurant.is_open then raise exception 'This restaurant is closed right now'; end if;

  create temporary table _cart on commit drop as
    select (e ->> 'menu_item_id')::uuid as menu_item_id, sum((e ->> 'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_items) e group by 1;
  select count(*) into _lines from _cart;
  if _lines = 0 then raise exception 'Your cart is empty'; end if;
  if _lines > 50 then raise exception 'Too many different items in one order'; end if;
  if exists (select 1 from _cart where quantity is null or quantity < 1 or quantity > 20) then
    raise exception 'Each item quantity must be between 1 and 20';
  end if;

  select count(*), coalesce(sum(m.price_cents * c.quantity), 0) into _matched, _subtotal
  from _cart c join public.menu_items m on m.id = c.menu_item_id
  where m.restaurant_id = p_restaurant_id and m.is_available;
  if _matched <> _lines then raise exception 'Some items are no longer available'; end if;

  insert into public.orders (customer_id, restaurant_id, subtotal_cents, delivery_fee_cents, total_cents,
                             customer_name, customer_phone, delivery_address, notes)
  values (_uid, p_restaurant_id, _subtotal, _restaurant.delivery_fee_cents, _subtotal + _restaurant.delivery_fee_cents,
          btrim(p_customer_name), btrim(p_customer_phone), btrim(p_delivery_address), btrim(coalesce(p_notes, '')))
  returning id into _order_id;

  insert into public.order_items (order_id, menu_item_id, name, unit_price_cents, quantity)
  select _order_id, m.id, m.name, m.price_cents, c.quantity
  from _cart c join public.menu_items m on m.id = c.menu_item_id;

  drop table _cart;
  return _order_id;
end;
$$;
revoke execute on function public.place_order(uuid, jsonb, text, text, text, text) from public, anon;
grant execute on function public.place_order(uuid, jsonb, text, text, text, text) to authenticated;

-- move an order along its allowed path
create or replace function public.update_order_status(p_order_id uuid, p_status public.order_status)
returns public.order_status language plpgsql security definer set search_path = public as $$
declare
  _uid uuid := auth.uid();
  _order public.orders%rowtype;
  _is_owner boolean;
  _ok boolean := false;
begin
  if _uid is null then raise exception 'Sign in first'; end if;
  select * into _order from public.orders where id = p_order_id for update;
  if not found then raise exception 'Order not found'; end if;
  _is_owner := exists (select 1 from public.restaurants where id = _order.restaurant_id and owner_id = _uid);

  if _is_owner then
    _ok := (_order.status, p_status) in (
      ('pending', 'accepted'), ('pending', 'cancelled'),
      ('accepted', 'preparing'), ('accepted', 'cancelled'),
      ('preparing', 'ready'), ('ready', 'out_for_delivery'), ('out_for_delivery', 'delivered'));
  elsif _order.customer_id = _uid then
    _ok := _order.status = 'pending' and p_status = 'cancelled';
  else
    raise exception 'Order not found';
  end if;

  if not _ok then raise exception 'This order cannot move from % to %', _order.status, p_status; end if;
  update public.orders set status = p_status where id = p_order_id;
  return p_status;
end;
$$;
revoke execute on function public.update_order_status(uuid, public.order_status) from public, anon;
grant execute on function public.update_order_status(uuid, public.order_status) to authenticated;

-- demo data
insert into public.restaurants (id, name, description, cuisine, address, image_url, delivery_fee_cents, prep_minutes) values
  ('11111111-0000-4000-8000-000000000001', 'Forno Rosso', 'Wood-fired Neapolitan pizza with 48-hour dough.', 'Pizza', '12 Mulberry Lane', '/images/restaurants/pizza.jpg', 249, 25),
  ('11111111-0000-4000-8000-000000000002', 'Kumo Sushi', 'Hand-pressed nigiri and rolls, cut to order.', 'Sushi', '88 Harbor Street', '/images/restaurants/sushi.jpg', 399, 35),
  ('11111111-0000-4000-8000-000000000003', 'Smash & Salt', 'Double smash burgers, hand-cut fries, thick shakes.', 'Burgers', '401 Grant Avenue', '/images/restaurants/burger.jpg', 199, 20),
  ('11111111-0000-4000-8000-000000000004', 'Calle Verde', 'Street tacos on fresh-pressed corn tortillas.', 'Mexican', '7 Alameda Court', '/images/restaurants/tacos.jpg', 249, 20),
  ('11111111-0000-4000-8000-000000000005', 'Saffron House', 'Slow-simmered curries and tandoor-baked breads.', 'Indian', '230 Juniper Road', '/images/restaurants/curry.jpg', 299, 30),
  ('11111111-0000-4000-8000-000000000006', 'Good Grain', 'Bright grain bowls and salads built to travel.', 'Healthy', '56 Linden Walk', '/images/restaurants/bowl.jpg', 199, 15);

insert into public.menu_items (restaurant_id, name, description, category, price_cents) values
  ('11111111-0000-4000-8000-000000000001', 'Margherita', 'San Marzano tomato, fior di latte, basil.', 'Pizza', 1400),
  ('11111111-0000-4000-8000-000000000001', 'Diavola', 'Spicy salami, chilli oil, mozzarella.', 'Pizza', 1650),
  ('11111111-0000-4000-8000-000000000001', 'Funghi', 'Roasted mushrooms, thyme, taleggio.', 'Pizza', 1600),
  ('11111111-0000-4000-8000-000000000001', 'Burrata & Tomato', 'Creamy burrata, heirloom tomato, olive oil.', 'Starters', 1100),
  ('11111111-0000-4000-8000-000000000001', 'Tiramisu', 'Espresso-soaked ladyfingers, mascarpone.', 'Desserts', 750),
  ('11111111-0000-4000-8000-000000000002', 'Salmon Nigiri (2)', 'Scottish salmon over seasoned rice.', 'Nigiri', 650),
  ('11111111-0000-4000-8000-000000000002', 'Tuna Nigiri (2)', 'Bluefin akami over seasoned rice.', 'Nigiri', 750),
  ('11111111-0000-4000-8000-000000000002', 'Spicy Tuna Roll', 'Tuna, chilli mayo, cucumber, sesame.', 'Rolls', 1150),
  ('11111111-0000-4000-8000-000000000002', 'Avocado Roll', 'Ripe avocado, shiso, toasted sesame.', 'Rolls', 850),
  ('11111111-0000-4000-8000-000000000002', 'Miso Soup', 'White miso, tofu, wakame.', 'Sides', 400),
  ('11111111-0000-4000-8000-000000000003', 'Double Smash', 'Two patties, American cheese, house sauce.', 'Burgers', 1250),
  ('11111111-0000-4000-8000-000000000003', 'Crispy Chicken', 'Buttermilk chicken, pickles, slaw.', 'Burgers', 1200),
  ('11111111-0000-4000-8000-000000000003', 'Mushroom Melt', 'Portobello, swiss, caramelised onion.', 'Burgers', 1150),
  ('11111111-0000-4000-8000-000000000003', 'Hand-cut Fries', 'Skin-on, sea salt.', 'Sides', 450),
  ('11111111-0000-4000-8000-000000000003', 'Vanilla Shake', 'Thick, with real vanilla bean.', 'Drinks', 600),
  ('11111111-0000-4000-8000-000000000004', 'Al Pastor Tacos (3)', 'Marinated pork, pineapple, cilantro.', 'Tacos', 1150),
  ('11111111-0000-4000-8000-000000000004', 'Carne Asada Tacos (3)', 'Grilled steak, onion, salsa roja.', 'Tacos', 1250),
  ('11111111-0000-4000-8000-000000000004', 'Mushroom Tacos (3)', 'Charred mushrooms, salsa verde.', 'Tacos', 1050),
  ('11111111-0000-4000-8000-000000000004', 'Chips & Guacamole', 'Fresh-fried chips, smashed avocado.', 'Sides', 700),
  ('11111111-0000-4000-8000-000000000004', 'Horchata', 'Rice milk, cinnamon, vanilla.', 'Drinks', 400),
  ('11111111-0000-4000-8000-000000000005', 'Butter Chicken', 'Tandoori chicken in tomato-butter sauce.', 'Curries', 1550),
  ('11111111-0000-4000-8000-000000000005', 'Paneer Tikka Masala', 'Charred paneer, spiced tomato gravy.', 'Curries', 1450),
  ('11111111-0000-4000-8000-000000000005', 'Dal Makhani', 'Black lentils simmered overnight.', 'Curries', 1200),
  ('11111111-0000-4000-8000-000000000005', 'Garlic Naan', 'Tandoor-baked, brushed with garlic butter.', 'Breads', 350),
  ('11111111-0000-4000-8000-000000000005', 'Mango Lassi', 'Alphonso mango, yoghurt, cardamom.', 'Drinks', 450),
  ('11111111-0000-4000-8000-000000000006', 'Harvest Bowl', 'Farro, sweet potato, kale, tahini.', 'Bowls', 1250),
  ('11111111-0000-4000-8000-000000000006', 'Green Goddess Bowl', 'Quinoa, avocado, edamame, herbs.', 'Bowls', 1300),
  ('11111111-0000-4000-8000-000000000006', 'Chicken Caesar', 'Romaine, grilled chicken, parmesan.', 'Salads', 1200),
  ('11111111-0000-4000-8000-000000000006', 'Lentil Soup', 'Red lentil, lemon, cumin.', 'Sides', 600),
  ('11111111-0000-4000-8000-000000000006', 'Cold-pressed Green Juice', 'Apple, cucumber, spinach, ginger.', 'Drinks', 650);

-- restaurants: delivery fee in paise
alter table public.restaurants
  add column delivery_fee_paise integer not null default 4900 check (delivery_fee_paise between 0 and 50000);
update public.restaurants set delivery_fee_paise = case
  when delivery_fee_cents <= 199 then 3900
  when delivery_fee_cents <= 299 then 4900
  else 5900 end;
comment on column public.restaurants.delivery_fee_cents is 'DEPRECATED: replaced by delivery_fee_paise';

-- menu items: price in paise
alter table public.menu_items
  add column price_paise integer not null default 100 check (price_paise between 100 and 10000000);
update public.menu_items set price_paise = price_cents * 30;
alter table public.menu_items drop constraint menu_items_price_cents_check;
alter table public.menu_items alter column price_cents set default 0;
comment on column public.menu_items.price_cents is 'DEPRECATED: replaced by price_paise';

-- orders: amounts in paise
alter table public.orders
  add column subtotal_paise integer not null default 0,
  add column delivery_fee_paise integer not null default 0,
  add column total_paise integer not null default 0;
update public.orders set subtotal_paise = subtotal_cents * 30, delivery_fee_paise = delivery_fee_cents * 30,
  total_paise = total_cents * 30 where subtotal_paise = 0 and total_cents > 0;
alter table public.orders alter column subtotal_cents set default 0;
alter table public.orders alter column delivery_fee_cents set default 0;
alter table public.orders alter column total_cents set default 0;
comment on column public.orders.subtotal_cents is 'DEPRECATED: replaced by subtotal_paise';
comment on column public.orders.delivery_fee_cents is 'DEPRECATED: replaced by delivery_fee_paise';
comment on column public.orders.total_cents is 'DEPRECATED: replaced by total_paise';

alter table public.order_items add column unit_price_paise integer not null default 0;
update public.order_items set unit_price_paise = unit_price_cents * 30 where unit_price_paise = 0 and unit_price_cents > 0;
alter table public.order_items alter column unit_price_cents set default 0;
comment on column public.order_items.unit_price_cents is 'DEPRECATED: replaced by unit_price_paise';

-- cuisine: one stored casing, case-insensitive lookups
create or replace function public.normalize_cuisine()
returns trigger language plpgsql set search_path = public as $$
begin
  new.cuisine := initcap(regexp_replace(btrim(new.cuisine), '\s+', ' ', 'g'));
  return new;
end; $$;
create trigger restaurants_normalize_cuisine before insert or update of cuisine on public.restaurants
  for each row execute function public.normalize_cuisine();
update public.restaurants set cuisine = cuisine;
create index restaurants_cuisine_lower_idx on public.restaurants (lower(cuisine));

-- place an order in paise
create or replace function public.place_order(
  p_restaurant_id uuid, p_items jsonb, p_customer_name text, p_customer_phone text,
  p_delivery_address text, p_notes text default ''
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  _uid uuid := auth.uid();
  _restaurant public.restaurants%rowtype;
  _order_id uuid;
  _subtotal integer;
  _lines integer;
  _matched integer;
begin
  if _uid is null then raise exception 'Sign in to place an order'; end if;
  if not public.has_role(_uid, 'customer') then raise exception 'Only customer accounts can place orders'; end if;
  if char_length(btrim(coalesce(p_customer_name, ''))) not between 1 and 120 then raise exception 'Enter your name'; end if;
  if char_length(btrim(coalesce(p_customer_phone, ''))) not between 5 and 30 then raise exception 'Enter a valid phone number'; end if;
  if char_length(btrim(coalesce(p_delivery_address, ''))) not between 5 and 300 then raise exception 'Enter a delivery address'; end if;
  if char_length(coalesce(p_notes, '')) > 500 then raise exception 'Notes are too long'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' then raise exception 'Your cart is empty'; end if;

  select * into _restaurant from public.restaurants where id = p_restaurant_id;
  if not found then raise exception 'Restaurant not found'; end if;
  if not _restaurant.is_open then raise exception 'This restaurant is closed right now'; end if;

  create temporary table _cart on commit drop as
    select (e ->> 'menu_item_id')::uuid as menu_item_id, sum((e ->> 'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_items) e group by 1;
  select count(*) into _lines from _cart;
  if _lines = 0 then raise exception 'Your cart is empty'; end if;
  if _lines > 50 then raise exception 'Too many different items in one order'; end if;
  if exists (select 1 from _cart where quantity is null or quantity < 1 or quantity > 20) then
    raise exception 'Each item quantity must be between 1 and 20';
  end if;

  select count(*), coalesce(sum(m.price_paise * c.quantity), 0) into _matched, _subtotal
  from _cart c join public.menu_items m on m.id = c.menu_item_id
  where m.restaurant_id = p_restaurant_id and m.is_available;
  if _matched <> _lines then raise exception 'Some items are no longer available'; end if;

  insert into public.orders (customer_id, restaurant_id, subtotal_paise, delivery_fee_paise, total_paise,
                             customer_name, customer_phone, delivery_address, notes)
  values (_uid, p_restaurant_id, _subtotal, _restaurant.delivery_fee_paise, _subtotal + _restaurant.delivery_fee_paise,
          btrim(p_customer_name), btrim(p_customer_phone), btrim(p_delivery_address), btrim(coalesce(p_notes, '')))
  returning id into _order_id;

  insert into public.order_items (order_id, menu_item_id, name, unit_price_paise, quantity)
  select _order_id, m.id, m.name, m.price_paise, c.quantity
  from _cart c join public.menu_items m on m.id = c.menu_item_id;

  drop table _cart;
  return _order_id;
end;
$$;
revoke execute on function public.place_order(uuid, jsonb, text, text, text, text) from public, anon;
grant execute on function public.place_order(uuid, jsonb, text, text, text, text) to authenticated;

alter table public.menu_items
  add column is_veg boolean,
  add column spice_level smallint check (spice_level between 1 and 3),
  add column image_url text check (image_url is null or char_length(image_url) <= 500);

ALTER TABLE public.restaurants
  ADD COLUMN location_area text CHECK (location_area IS NULL OR char_length(location_area) <= 80),
  ADD COLUMN is_verified boolean NOT NULL DEFAULT true,
  ADD COLUMN is_active boolean NOT NULL DEFAULT true;

ALTER TABLE public.menu_items
  ADD COLUMN price_source text CHECK (price_source IS NULL OR price_source IN ('menu', 'estimate', 'review'));

COMMENT ON COLUMN public.restaurants.is_verified IS 'False when the listed prices are not confirmed for this branch.';
COMMENT ON COLUMN public.restaurants.is_active IS 'False hides the restaurant from customers.';
COMMENT ON COLUMN public.menu_items.price_source IS 'Where the price came from: menu (published), estimate, or review. NULL = set by the owner.';

CREATE INDEX restaurants_is_active_idx ON public.restaurants (is_active);

DROP POLICY "Visitors browse restaurants" ON public.restaurants;
DROP POLICY "Signed-in users browse restaurants" ON public.restaurants;
CREATE POLICY "Visitors browse restaurants" ON public.restaurants FOR SELECT TO anon USING (is_active);
CREATE POLICY "Signed-in users browse restaurants" ON public.restaurants FOR SELECT TO authenticated
  USING (is_active OR owner_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.protect_restaurant_flags()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  -- Signed-in app users (owners) cannot verify or hide/unhide a restaurant themselves.
  IF (SELECT auth.uid()) IS NOT NULL THEN
    IF TG_OP = 'INSERT' THEN
      NEW.is_verified := true;
      NEW.is_active := true;
    ELSE
      NEW.is_verified := OLD.is_verified;
      NEW.is_active := OLD.is_active;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER protect_restaurant_flags
  BEFORE INSERT OR UPDATE ON public.restaurants
  FOR EACH ROW EXECUTE FUNCTION public.protect_restaurant_flags();

-- Andhra and Karnataka demo restaurants and dishes (prices in paise). Already applied to the database; kept here for reference.
insert into public.restaurants (id, name, description, cuisine, address, image_url, delivery_fee_paise, prep_minutes) values
  ('11111111-0000-4000-8000-000000000014', 'Godavari Ruchulu', 'Home-style Andhra meals from the Godavari delta.', 'Andhra', '18 Rajahmundry Road', '/images/restaurants/godavari.jpg', 4900, 25),
  ('11111111-0000-4000-8000-000000000015', 'Guntur Mirchi House', 'Fiery Guntur chilli curries and gongura specials.', 'Andhra', '6 Brodipet Lane', '/images/restaurants/guntur.jpg', 4900, 30),
  ('11111111-0000-4000-8000-000000000016', 'Nellore Vindu', 'Coastal Andhra seafood and dum biryani.', 'Andhra', '41 Trunk Road', '/images/restaurants/nellore.jpg', 4900, 35),
  ('11111111-0000-4000-8000-000000000017', 'Mysuru Tiffin Room', 'Classic Old Mysuru tiffin, dosas and sweets.', 'Karnataka', '11 Sayyaji Rao Road', '/images/restaurants/mysuru.jpg', 3900, 20),
  ('11111111-0000-4000-8000-000000000018', 'Mangalore Kitchen', 'Coastal Karnataka seafood with soft neer dosa.', 'Karnataka', '27 Hampankatta Street', '/images/restaurants/mangalore.jpg', 4900, 30),
  ('11111111-0000-4000-8000-000000000019', 'Coorg Spice Trail', 'Kodava hill cooking with pepper and kachampuli.', 'Karnataka', '8 Madikeri Hill Road', '/images/restaurants/coorg.jpg', 4900, 35);

insert into public.menu_items (restaurant_id, name, description, category, price_paise, is_veg, spice_level, image_url) values
  ('11111111-0000-4000-8000-000000000014', 'Pesarattu', 'Crisp green gram dosa with ginger chutney.', 'Main', 9900, true, 2, '/images/menu/pesarattu.jpg'),
  ('11111111-0000-4000-8000-000000000014', 'Pulihora', 'Tangy tamarind rice with peanuts and curry leaves.', 'Rice', 10900, true, 2, '/images/menu/pulihora.jpg'),
  ('11111111-0000-4000-8000-000000000014', 'Pappu', 'Comforting toor dal finished with ghee.', 'Main', 11900, true, 1, '/images/menu/pappu.jpg'),
  ('11111111-0000-4000-8000-000000000014', 'Bobbatlu', 'Sweet flatbread with a jaggery-lentil filling.', 'Dessert', 7900, true, 1, '/images/menu/bobbatlu.jpg'),
  ('11111111-0000-4000-8000-000000000015', 'Andhra Chicken Curry', 'Bone-in chicken in a bold Guntur chilli gravy.', 'Main', 22900, false, 3, '/images/menu/andhra-chicken-curry.jpg'),
  ('11111111-0000-4000-8000-000000000015', 'Gongura Pachadi', 'Sour sorrel leaf chutney with garlic and chilli.', 'Side', 6900, true, 3, '/images/menu/gongura-pachadi.jpg'),
  ('11111111-0000-4000-8000-000000000015', 'Gutti Vankaya', 'Baby brinjals stuffed with peanut-sesame masala.', 'Main', 17900, true, 3, '/images/menu/gutti-vankaya.jpg'),
  ('11111111-0000-4000-8000-000000000015', 'Ulavacharu', 'Slow-simmered horse gram soup with cream.', 'Starter', 9900, true, 2, '/images/menu/ulavacharu.jpg'),
  ('11111111-0000-4000-8000-000000000016', 'Hyderabadi Biryani', 'Dum-cooked basmati and chicken with saffron.', 'Rice', 24900, false, 2, '/images/menu/hyderabadi-biryani.jpg'),
  ('11111111-0000-4000-8000-000000000016', 'Royyala Iguru', 'Prawns fried dry with onion, chilli and curry leaves.', 'Starter', 24900, false, 3, '/images/menu/royyala-iguru.jpg'),
  ('11111111-0000-4000-8000-000000000016', 'Perugu Pachadi', 'Cooling yoghurt chutney with tempered mustard.', 'Side', 6900, true, 1, '/images/menu/perugu-pachadi.jpg'),
  ('11111111-0000-4000-8000-000000000016', 'Sarva Pindi', 'Pan-crisped rice flour pancake with chana dal.', 'Bread', 8900, true, 2, '/images/menu/sarva-pindi.jpg'),
  ('11111111-0000-4000-8000-000000000017', 'Mysore Masala Dosa', 'Crisp dosa with red chutney and potato palya.', 'Main', 11900, true, 2, '/images/menu/mysore-masala-dosa.jpg'),
  ('11111111-0000-4000-8000-000000000017', 'Bisi Bele Bath', 'Hot spiced rice and lentils with vegetables.', 'Rice', 12900, true, 2, '/images/menu/bisi-bele-bath.jpg'),
  ('11111111-0000-4000-8000-000000000017', 'Udupi Sambar and Idli', 'Steamed idlis with temple-style sambar.', 'Main', 8900, true, 1, '/images/menu/udupi-sambar-and-idli.jpg'),
  ('11111111-0000-4000-8000-000000000017', 'Mysore Pak', 'Melt-in-the-mouth gram flour and ghee sweet.', 'Dessert', 9900, true, 1, '/images/menu/mysore-pak.jpg'),
  ('11111111-0000-4000-8000-000000000018', 'Mangalorean Fish Curry', 'Kingfish in a tangy red coconut gravy.', 'Main', 24900, false, 3, '/images/menu/mangalorean-fish-curry.jpg'),
  ('11111111-0000-4000-8000-000000000018', 'Neer Dosa', 'Thin, lacy rice crepes, soft and delicate.', 'Bread', 6900, true, 1, '/images/menu/neer-dosa.jpg'),
  ('11111111-0000-4000-8000-000000000018', 'Kundapura Chicken Sukka', 'Dry chicken with roasted coconut masala.', 'Starter', 22900, false, 3, '/images/menu/kundapura-chicken-sukka.jpg'),
  ('11111111-0000-4000-8000-000000000018', 'Obbattu', 'Sweet stuffed flatbread with dal and jaggery.', 'Dessert', 7900, true, 1, '/images/menu/obbattu.jpg'),
  ('11111111-0000-4000-8000-000000000019', 'Kodava Pandi Curry', 'Coorg pork curry with pepper and kachampuli.', 'Main', 24900, false, 3, '/images/menu/kodava-pandi-curry.jpg'),
  ('11111111-0000-4000-8000-000000000019', 'Akki Roti', 'Rice flour flatbread with onion and dill.', 'Bread', 7900, true, 1, '/images/menu/akki-roti.jpg'),
  ('11111111-0000-4000-8000-000000000019', 'Ragi Mudde with Saaru', 'Finger millet balls with a peppery broth.', 'Main', 12900, true, 2, '/images/menu/ragi-mudde-with-saaru.jpg'),
  ('11111111-0000-4000-8000-000000000019', 'Dharwad Pedha', 'Caramelised milk sweet from Dharwad.', 'Dessert', 8900, true, 1, '/images/menu/dharwad-pedha.jpg');

-- Second batch: five more restaurants per cuisine, bringing each to 8.
insert into public.restaurants (id, name, description, cuisine, address, image_url, delivery_fee_paise, prep_minutes) values
  ('11111111-0000-4000-8000-000000000020', 'Charminar Dum Biryani', 'A biryani house slow-cooking every pot on dum.', 'Andhra', '3 Nizam Bazaar Road', '/images/restaurants/charminar-dum-biryani.jpg', 4900, 40),
  ('11111111-0000-4000-8000-000000000021', 'Amaravati Tiffin Room', 'Morning tiffin, pesarattu and festival sweets.', 'Andhra', '52 Krishna Ghat Street', '/images/restaurants/amaravati-tiffin-room.jpg', 3900, 20),
  ('11111111-0000-4000-8000-000000000022', 'Pachadi & Podi', 'A chutney specialist grinding pachadis fresh each day.', 'Andhra', '9 Tenali Market Lane', '/images/restaurants/pachadi-and-podi.jpg', 3900, 20),
  ('11111111-0000-4000-8000-000000000023', 'Vizag Beach Kitchen', 'Coastal seafood straight from the Visakhapatnam harbour.', 'Andhra', '14 Beach Road', '/images/restaurants/vizag-beach-kitchen.jpg', 4900, 35),
  ('11111111-0000-4000-8000-000000000024', 'Rayalaseema Ruchulu', 'Bold, chilli-forward curries from the Rayalaseema heartland.', 'Andhra', '31 Kurnool Fort Road', '/images/restaurants/rayalaseema-ruchulu.jpg', 4900, 30),
  ('11111111-0000-4000-8000-000000000025', 'Chamundi Dosa Cafe', 'A Mysore dosa cafe with butter-crisp dosas all day.', 'Karnataka', '5 Chamundi Hill Road', '/images/restaurants/chamundi-dosa-cafe.jpg', 3900, 20),
  ('11111111-0000-4000-8000-000000000026', 'Udupi Krishna Bhavan', 'Temple-town vegetarian cooking without onion or garlic.', 'Karnataka', '22 Car Street', '/images/restaurants/udupi-krishna-bhavan.jpg', 3900, 25),
  ('11111111-0000-4000-8000-000000000027', 'Kundapura Coast Shack', 'Coastal seafood and fiery sukka from Kundapura.', 'Karnataka', '7 Kodi Beach Road', '/images/restaurants/kundapura-coast-shack.jpg', 4900, 35),
  ('11111111-0000-4000-8000-000000000028', 'Malnad Mudde Mane', 'Millet-based village meals from the Malnad hills.', 'Karnataka', '16 Shimoga Main Road', '/images/restaurants/malnad-mudde-mane.jpg', 4900, 30),
  ('11111111-0000-4000-8000-000000000029', 'Dharwad Sweet House', 'A North Karnataka sweet shop famous for its pedha.', 'Karnataka', '2 Line Bazaar', '/images/restaurants/dharwad-sweet-house.jpg', 3900, 20);

-- Dishes come from the same 12 Andhra and 12 Karnataka dishes; a dish can be sold by several restaurants but never twice on one menu.
insert into public.menu_items (restaurant_id, name, description, category, price_paise, is_veg, spice_level, image_url) values
  ('11111111-0000-4000-8000-000000000020', 'Hyderabadi Biryani', 'House dum biryani with long-grain basmati and saffron.', 'Rice', 23900, false, 2, '/images/menu/hyderabadi-biryani.jpg'),
  ('11111111-0000-4000-8000-000000000020', 'Andhra Chicken Curry', 'Spicy chicken curry served alongside the biryani.', 'Main', 21900, false, 3, '/images/menu/andhra-chicken-curry.jpg'),
  ('11111111-0000-4000-8000-000000000020', 'Perugu Pachadi', 'Cool yoghurt chutney to balance the heat.', 'Side', 6900, true, 1, '/images/menu/perugu-pachadi.jpg'),
  ('11111111-0000-4000-8000-000000000021', 'Pesarattu', 'Green gram dosa with onion and ginger chutney.', 'Main', 8900, true, 2, '/images/menu/pesarattu.jpg'),
  ('11111111-0000-4000-8000-000000000021', 'Sarva Pindi', 'Crisp rice flour pancake with sesame and chana dal.', 'Bread', 7900, true, 2, '/images/menu/sarva-pindi.jpg'),
  ('11111111-0000-4000-8000-000000000021', 'Pulihora', 'Temple-style tamarind rice with peanuts.', 'Rice', 9900, true, 2, '/images/menu/pulihora.jpg'),
  ('11111111-0000-4000-8000-000000000021', 'Bobbatlu', 'Ghee-roasted sweet flatbread with jaggery filling.', 'Dessert', 6900, true, 1, '/images/menu/bobbatlu.jpg'),
  ('11111111-0000-4000-8000-000000000022', 'Gongura Pachadi', 'Stone-ground sorrel leaf chutney with red chilli.', 'Side', 7900, true, 3, '/images/menu/gongura-pachadi.jpg'),
  ('11111111-0000-4000-8000-000000000022', 'Perugu Pachadi', 'Yoghurt chutney with cucumber and mustard tempering.', 'Side', 6900, true, 1, '/images/menu/perugu-pachadi.jpg'),
  ('11111111-0000-4000-8000-000000000022', 'Pappu', 'Plain toor dal with ghee, made for mixing with pachadi.', 'Main', 10900, true, 1, '/images/menu/pappu.jpg'),
  ('11111111-0000-4000-8000-000000000023', 'Royyala Iguru', 'Harbour-fresh prawns fried dry with chilli and curry leaves.', 'Starter', 24900, false, 3, '/images/menu/royyala-iguru.jpg'),
  ('11111111-0000-4000-8000-000000000023', 'Pulihora', 'Tangy tamarind rice, a coastal lunch staple.', 'Rice', 10900, true, 2, '/images/menu/pulihora.jpg'),
  ('11111111-0000-4000-8000-000000000023', 'Ulavacharu', 'Thick horse gram soup finished with fresh cream.', 'Starter', 10900, true, 2, '/images/menu/ulavacharu.jpg'),
  ('11111111-0000-4000-8000-000000000024', 'Gutti Vankaya', 'Stuffed baby brinjals in a fiery peanut gravy.', 'Main', 16900, true, 3, '/images/menu/gutti-vankaya.jpg'),
  ('11111111-0000-4000-8000-000000000024', 'Andhra Chicken Curry', 'Country-style chicken curry with extra chilli.', 'Main', 23900, false, 3, '/images/menu/andhra-chicken-curry.jpg'),
  ('11111111-0000-4000-8000-000000000024', 'Gongura Pachadi', 'Sharp, sour sorrel chutney with garlic.', 'Side', 6900, true, 3, '/images/menu/gongura-pachadi.jpg'),
  ('11111111-0000-4000-8000-000000000025', 'Mysore Masala Dosa', 'Butter-crisp dosa lined with spicy red chutney.', 'Main', 12900, true, 2, '/images/menu/mysore-masala-dosa.jpg'),
  ('11111111-0000-4000-8000-000000000025', 'Neer Dosa', 'Soft, lacy rice crepes with coconut chutney.', 'Bread', 7900, true, 1, '/images/menu/neer-dosa.jpg'),
  ('11111111-0000-4000-8000-000000000025', 'Mysore Pak', 'Ghee-rich gram flour sweet, cut fresh.', 'Dessert', 8900, true, 1, '/images/menu/mysore-pak.jpg'),
  ('11111111-0000-4000-8000-000000000026', 'Udupi Sambar and Idli', 'Steamed idlis with mildly sweet Udupi sambar.', 'Main', 9900, true, 1, '/images/menu/udupi-sambar-and-idli.jpg'),
  ('11111111-0000-4000-8000-000000000026', 'Bisi Bele Bath', 'Hot lentil rice with vegetables and ghee.', 'Rice', 11900, true, 2, '/images/menu/bisi-bele-bath.jpg'),
  ('11111111-0000-4000-8000-000000000026', 'Obbattu', 'Festival flatbread stuffed with dal and jaggery.', 'Dessert', 6900, true, 1, '/images/menu/obbattu.jpg'),
  ('11111111-0000-4000-8000-000000000027', 'Kundapura Chicken Sukka', 'Dry chicken tossed in roasted coconut masala.', 'Starter', 23900, false, 3, '/images/menu/kundapura-chicken-sukka.jpg'),
  ('11111111-0000-4000-8000-000000000027', 'Mangalorean Fish Curry', 'Fresh catch in a tangy red coconut gravy.', 'Main', 24900, false, 3, '/images/menu/mangalorean-fish-curry.jpg'),
  ('11111111-0000-4000-8000-000000000027', 'Neer Dosa', 'Thin rice crepes to mop up the curry.', 'Bread', 6900, true, 1, '/images/menu/neer-dosa.jpg'),
  ('11111111-0000-4000-8000-000000000028', 'Ragi Mudde with Saaru', 'Finger millet balls with a peppery greens broth.', 'Main', 11900, true, 2, '/images/menu/ragi-mudde-with-saaru.jpg'),
  ('11111111-0000-4000-8000-000000000028', 'Akki Roti', 'Rice flour flatbread with onion, dill and chilli.', 'Bread', 8900, true, 1, '/images/menu/akki-roti.jpg'),
  ('11111111-0000-4000-8000-000000000028', 'Kodava Pandi Curry', 'Dark, peppery pork curry soured with kachampuli.', 'Main', 24900, false, 3, '/images/menu/kodava-pandi-curry.jpg'),
  ('11111111-0000-4000-8000-000000000029', 'Dharwad Pedha', 'Slow-caramelised milk sweet rolled in sugar.', 'Dessert', 7900, true, 1, '/images/menu/dharwad-pedha.jpg'),
  ('11111111-0000-4000-8000-000000000029', 'Mysore Pak', 'Soft, ghee-soaked gram flour squares.', 'Dessert', 9900, true, 1, '/images/menu/mysore-pak.jpg'),
  ('11111111-0000-4000-8000-000000000029', 'Obbattu', 'Sweet stuffed flatbread served warm with ghee.', 'Dessert', 7900, true, 1, '/images/menu/obbattu.jpg');


-- Kalikiri fried chicken restaurants (prices in paise). Already applied to the database; kept here for reference.
-- Every price carries its source in price_source and in the comment above it:
--   menu     = published on the restaurant's own menu
--   estimate = midpoint of prices published by other outlets, rounded to a whole rupee; NOT confirmed for Kalikiri
--   review   = quoted in a customer review, not on a menu
-- Five Star Chicken ranges were read on 2026-12-25 from Zomato listings of the Anantapur, Kurnool, Puttur,
-- Brookefield, Wilson Garden, Sarjapur Road and Perungudi outlets.

insert into public.restaurants (id, name, description, cuisine, location_area, address, image_url, delivery_fee_paise, prep_minutes, is_verified, is_active) values
  ('11111111-0000-4000-8000-000000000030', 'Chicken Hub', 'Crispy fried chicken boxes, wings and rolls on TB Road 1.', 'Andhra', 'Kalikiri', 'TB Road 1, Kalikiri', '/images/restaurants/chicken-hub.jpg', 3900, 25, true, true),
  ('11111111-0000-4000-8000-000000000031', 'Five Star Chicken', 'Fried chicken in four flavours, snacks, burgers and rolls.', 'Andhra', 'Kalikiri', 'Kalikiri', '/images/restaurants/five-star-chicken.jpg', 4900, 30, false, true),
  -- Hidden from customers (is_active = false) and without menus: their prices are not published.
  ('11111111-0000-4000-8000-000000000032', 'FFC', 'Fried chicken outlet in Kalikiri. Prices not published.', 'Andhra', 'Kalikiri', 'Kalikiri', null, 4900, 30, false, false),
  ('11111111-0000-4000-8000-000000000033', 'TFC', 'Fried chicken outlet in Kalikiri. Prices not published.', 'Andhra', 'Kalikiri', 'Kalikiri', null, 4900, 30, false, false),
  ('11111111-0000-4000-8000-000000000034', 'KFC', 'Fried chicken outlet in Kalikiri. Prices not published.', 'Andhra', 'Kalikiri', 'Kalikiri', null, 4900, 30, false, false);
-- Sana Fried Chicken (NH 71) is deliberately not added: its item prices are not published.

-- Chicken Hub. Only two dishes so far: the other ten (Mini Box, Medium Bucket, Apple Chicken, Hot Wings, Honey Wings,
-- Chicken Strips, Crispy Chicken Wrap, Aloo Roll, Crispy Chicken Roll, Masala Fries) wait for the published menu prices.
insert into public.menu_items (restaurant_id, name, description, category, price_paise, price_source, is_veg, spice_level) values
  -- source: estimate (no published price found; needs confirmation)
  ('11111111-0000-4000-8000-000000000030', 'Crispy Fried Chicken Large Bucket (16 pcs)', '16 pieces of crispy fried chicken with Pepsi and fries.', 'Main', 59900, 'estimate', false, 2),
  -- source: review (customer review quoting Rs 100, not the menu)
  ('11111111-0000-4000-8000-000000000030', 'Chicken Tikka Roll', 'Chicken tikka wrapped in a soft paratha with onions.', 'Starter', 10000, 'review', false, 2);

-- Five Star Chicken: standard outlet prices, not confirmed for the Kalikiri branch.
insert into public.menu_items (restaurant_id, name, description, category, price_paise, price_source, is_veg, spice_level) values
  -- source: estimate (midpoint of Rs 85-125 per piece)
  ('11111111-0000-4000-8000-000000000031', 'Classic Fried Chicken (1 pc)', 'One piece in Thai Crispy, Crunchy Masala, Hot ''N Smokey or Southern Spice.', 'Main', 10500, 'estimate', false, 2),
  -- source: estimate (single listing at Rs 129)
  ('11111111-0000-4000-8000-000000000031', 'Chicken 65', 'Boneless chicken fried with chilli and curry leaves.', 'Starter', 12900, 'estimate', false, 3),
  -- source: estimate (price supplied with the task: Rs 599)
  ('11111111-0000-4000-8000-000000000031', 'Lollipop Bucket (10 pcs)', 'Ten fried chicken lollipops to share.', 'Main', 59900, 'estimate', false, 2),
  -- source: estimate (midpoint of Rs 99-110, rounded up from Rs 104.50)
  ('11111111-0000-4000-8000-000000000031', 'Chicken Popcorn', 'Bite-sized chicken in a seasoned crispy coating.', 'Snack', 10500, 'estimate', false, 2),
  -- source: estimate (Rs 80 at two outlets)
  ('11111111-0000-4000-8000-000000000031', 'Chicken Nuggets (4 pcs)', 'Golden crumbed chicken nuggets.', 'Snack', 8000, 'estimate', false, 1),
  -- source: estimate (midpoint of Rs 85-89)
  ('11111111-0000-4000-8000-000000000031', 'Chicken Fingers (3 pcs)', 'Minced chicken fingers with green chilli.', 'Snack', 8700, 'estimate', false, 2),
  -- source: estimate (single listing at Rs 119)
  ('11111111-0000-4000-8000-000000000031', 'Chicken Cheese Shots (6 pcs)', 'Crispy chicken bites with a melted cheese centre.', 'Snack', 11900, 'estimate', false, 1),
  -- source: estimate (single listing at Rs 85)
  ('11111111-0000-4000-8000-000000000031', 'Masala Fries', 'French fries tossed in masala seasoning.', 'Side', 8500, 'estimate', true, 2),
  -- source: estimate (Rs 99 at two outlets)
  ('11111111-0000-4000-8000-000000000031', 'Crispy Chicken Burger', 'Crispy chicken patty in a soft bun with mayo.', 'Main', 9900, 'estimate', false, 1),
  -- source: estimate (midpoint of Rs 99-130, rounded up from Rs 114.50)
  ('11111111-0000-4000-8000-000000000031', 'Chicken Roll', 'Chicken fingers wrapped in paratha with sauce and vegetables.', 'Starter', 11500, 'estimate', false, 2),
  -- source: estimate (midpoint of Rs 119-125)
  ('11111111-0000-4000-8000-000000000031', 'Chicken Seekh Roll', 'Minced chicken seekh wrapped in paratha with tandoori sauce.', 'Starter', 12200, 'estimate', false, 2),
  -- source: estimate (midpoint of Rs 99-105)
  ('11111111-0000-4000-8000-000000000031', 'Veg Roll', 'Vegetable patty wrapped in paratha with sauce.', 'Starter', 10200, 'estimate', true, 1),
  -- source: estimate (midpoint of Rs 119-125)
  ('11111111-0000-4000-8000-000000000031', 'Chicken Tandoori Roll', 'Tandoori chicken filling wrapped in paratha with vegetables.', 'Starter', 12200, 'estimate', false, 2);


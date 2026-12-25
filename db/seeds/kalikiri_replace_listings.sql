-- Kalikiri, fourth pass. Applied to the database; kept here for reference. Supersedes the Kalikiri rows in
-- kalikiri_fried_chicken.sql, kalikiri_menus_update.sql and kalikiri_family_restaurants.sql.
-- Result: six visible Kalikiri restaurants. Swagath (verified, 19 dishes) is unchanged; the other five are
-- unverified and have no menu items, because no item prices are published. Non-Kalikiri data is untouched.
-- Not added: Sana Fried Chicken, Lickees, Chai Club, Hotel Nandini, Bismillah Tiffin Center.
-- FFC (...032) and KFC (...034) stay as hidden rows (is_active = false) from the first pass.

-- Chicken Hub and Five Star Chicken are removed with their menus. The guards keep a restaurant that has
-- orders (none had any); such a restaurant must be hidden with is_active = false instead.
delete from public.menu_items where restaurant_id in ('11111111-0000-4000-8000-000000000030','11111111-0000-4000-8000-000000000031')
  and not exists (select 1 from public.orders o where o.restaurant_id = menu_items.restaurant_id)
  and not exists (select 1 from public.order_items oi where oi.menu_item_id = menu_items.id);
delete from public.restaurants where id in ('11111111-0000-4000-8000-000000000030','11111111-0000-4000-8000-000000000031')
  and not exists (select 1 from public.orders o where o.restaurant_id = restaurants.id)
  and not exists (select 1 from public.menu_items m where m.restaurant_id = restaurants.id);

-- Romantic Family and Dreams Family already existed without menus or orders: updated in place.
update public.restaurants set description = 'Family dining with Mogalai biryani, Indo-Chinese and chicken dishes (unverified).'
  where id = '11111111-0000-4000-8000-000000000036';
update public.restaurants set description = 'Highway-side family eatery on the Chennai–Anantapur Highway, known for egg parota and chicken lollipop (unverified).',
  address = 'Chennai–Anantapur Highway, Kalikiri'
  where id = '11111111-0000-4000-8000-000000000037';
-- The hidden TFC row becomes the visible TFC Fried Chicken listing.
update public.restaurants set name = 'TFC Fried Chicken', description = 'New fried chicken spot on Madanapalle Road, opened December 2026 (unverified).',
  address = 'Madanapalle Road, Kalikiri', image_url = '/images/restaurants/tfc-fried-chicken.jpg', delivery_fee_paise = 3900, prep_minutes = 25, is_verified = false, is_active = true
  where id = '11111111-0000-4000-8000-000000000033';
-- The delivery time is stored in prep_minutes (20 to 40); there is no delivery_time_min column.
insert into public.restaurants (id, name, description, cuisine, location_area, address, image_url, delivery_fee_paise, prep_minutes, is_verified, is_active) values
  ('11111111-0000-4000-8000-000000000038', 'Dharani Hotel', 'Long-running hotel and A/C dining room on Madanapalle Road, known for biryani (unverified).', 'Andhra', 'Kalikiri', 'Madanapalle Road, Kalikiri', '/images/restaurants/dharani-hotel.jpg', 4900, 35, false, true),
  ('11111111-0000-4000-8000-000000000039', 'Ruchi Restaurant', 'Casual North Indian dhaba-style spot at Kalikiri Cross, known for biryani and chicken karahi (unverified).', 'Indian', 'Kalikiri', 'Kalikiri Cross, Kalikiri', '/images/restaurants/ruchi-restaurant.jpg', 4900, 30, false, true);

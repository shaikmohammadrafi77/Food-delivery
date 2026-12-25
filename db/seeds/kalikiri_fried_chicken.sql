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

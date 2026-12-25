-- Kalikiri menus and prices, second pass (prices in paise). Applied to the database; kept here for reference.
-- Every price carries its source in price_source and in the comment above it:
--   menu               = published on the restaurant's own menu
--   regional_reference = published by another outlet of the same restaurant (Chicken Hub: Swiggy, Piler outlet); NOT the Kalikiri counter price
--   estimate           = chain benchmark or midpoint of other outlets; NOT confirmed for Kalikiri
--   review             = quoted in a customer review, not on a menu
-- FFC, TFC, KFC and Sana Fried Chicken get no menus: their prices are unpublished.

update public.restaurants set location_area = 'Kalikiri', is_verified = true,
  description = 'Crispy fried chicken, wings and rolls on TB Road 1. Prices are regional references from the Piler outlet.'
  where id = '11111111-0000-4000-8000-000000000030';
update public.restaurants set is_verified = false,
  description = 'Fried chicken in four flavours, snacks, burgers and rolls. Prices are chain estimates (unverified).'
  where id = '11111111-0000-4000-8000-000000000031';
insert into public.restaurants (id, name, description, cuisine, location_area, address, image_url, delivery_fee_paise, prep_minutes, is_verified, is_active) values
  ('11111111-0000-4000-8000-000000000035', 'Swagath Multicuisine Restaurant A/C', 'Multicuisine family restaurant: biryani, tandoori, kababs and Indo-Chinese rice dishes.', 'Andhra', 'Kalikiri', 'Kalikiri Cross Road, Kalikiri', '/images/restaurants/swagath-multicuisine.jpg', 4900, 35, true, true);

-- Chicken Hub: superseded prices
-- source: regional_reference (Swiggy, Piler outlet: Rs 120; replaces the Rs 100 review price)
update public.menu_items set price_paise = 12000, price_source = 'regional_reference'
  where restaurant_id = '11111111-0000-4000-8000-000000000030' and name = 'Chicken Tikka Roll';

insert into public.menu_items (restaurant_id, name, description, category, price_paise, price_source, is_veg, spice_level) values
  -- source: regional_reference (Swiggy, Piler outlet: Rs 90)
  ('11111111-0000-4000-8000-000000000030', 'Egg Roll', 'Egg omelette rolled in a soft paratha with onions.', 'Starter', 9000, 'regional_reference', false, 2),
  -- source: regional_reference (Swiggy, Piler outlet: Rs 99)
  ('11111111-0000-4000-8000-000000000030', 'Aloo Roll', 'Spiced potato filling rolled in a soft paratha.', 'Starter', 9900, 'regional_reference', true, 2),
  -- source: regional_reference (Swiggy, Piler outlet: Rs 99)
  ('11111111-0000-4000-8000-000000000030', 'Cheese Roll', 'Melted cheese and vegetables rolled in a soft paratha.', 'Starter', 9900, 'regional_reference', true, 1),
  -- source: regional_reference (Swiggy, Piler outlet: Rs 99)
  ('11111111-0000-4000-8000-000000000030', 'Paneer Roll', 'Spiced paneer rolled in a soft paratha with onions.', 'Starter', 9900, 'regional_reference', true, 2),
  -- source: regional_reference (Swiggy, Piler outlet: Rs 120)
  ('11111111-0000-4000-8000-000000000030', 'Chicken Shawarma', 'Shaved spiced chicken with garlic sauce in a wrap.', 'Starter', 12000, 'regional_reference', false, 2),
  -- source: regional_reference (Swiggy, Piler outlet: Rs 139)
  ('11111111-0000-4000-8000-000000000030', 'Crispy Chicken Roll', 'Crispy fried chicken strips rolled in a paratha with mayo.', 'Starter', 13900, 'regional_reference', false, 2),
  -- source: regional_reference (Swiggy, Piler outlet: Rs 199)
  ('11111111-0000-4000-8000-000000000030', 'Hot Wings (7 pcs)', 'Seven spicy crispy fried chicken wings.', 'Starter', 19900, 'regional_reference', false, 3),
  -- source: regional_reference (Swiggy, Piler outlet: Rs 249)
  ('11111111-0000-4000-8000-000000000030', 'Crispy Chicken Wrap & Fries + Pepsi Combo', 'Crispy chicken wrap with fries and a Pepsi.', 'Main', 24900, 'regional_reference', false, 2),
  -- source: regional_reference (Swiggy, Piler outlet: Rs 249)
  ('11111111-0000-4000-8000-000000000030', 'Hot & Crispy Chicken (2 pcs) Combo', 'Two pieces of hot and crispy fried chicken with sides.', 'Main', 24900, 'regional_reference', false, 3);

-- Five Star Chicken: new chain benchmark midpoints (unverified for Kalikiri)
-- source: estimate (chain benchmark midpoint: Rs 55)
update public.menu_items set price_paise = 5500 where restaurant_id = '11111111-0000-4000-8000-000000000031' and name = 'Chicken Fingers (3 pcs)';
-- source: estimate (chain benchmark midpoint: Rs 82.50)
update public.menu_items set price_paise = 8250 where restaurant_id = '11111111-0000-4000-8000-000000000031'
  and name in ('Chicken Roll', 'Chicken Seekh Roll', 'Chicken Tandoori Roll');
-- source: estimate (chain benchmark midpoint: Rs 102.50)
update public.menu_items set price_paise = 10250 where restaurant_id = '11111111-0000-4000-8000-000000000031' and name = 'Classic Fried Chicken (1 pc)';

insert into public.menu_items (restaurant_id, name, description, category, price_paise, price_source, is_veg, spice_level) values
  -- source: estimate (chain benchmark midpoint: Rs 90)
  ('11111111-0000-4000-8000-000000000031', 'Krisper Roll', 'Crispy chicken krisper wrapped in paratha with sauce.', 'Main', 9000, 'estimate', false, 2),
  -- source: estimate (chain benchmark midpoint: Rs 129)
  ('11111111-0000-4000-8000-000000000031', 'Peri Peri Wings (4 pcs)', 'Four fried wings tossed in peri peri seasoning.', 'Starter', 12900, 'estimate', false, 3),
  -- source: estimate (chain benchmark midpoint: Rs 449.50)
  ('11111111-0000-4000-8000-000000000031', 'Mini Bucket (5 pcs)', 'Five pieces of fried chicken to share.', 'Main', 44950, 'estimate', false, 2);

-- Swagath Multicuisine: published menu, Kalikiri Cross Road
insert into public.menu_items (restaurant_id, name, description, category, price_paise, price_source, is_veg, spice_level) values
  -- source: menu (Rs 60)
  ('11111111-0000-4000-8000-000000000035', 'Veg Fried Rice', 'Wok-tossed rice with mixed vegetables.', 'Rice', 6000, 'menu', true, 1),
  -- source: menu (Rs 60)
  ('11111111-0000-4000-8000-000000000035', 'Gobi Rice', 'Fried rice tossed with crispy cauliflower.', 'Rice', 6000, 'menu', true, 2),
  -- source: menu (Rs 60)
  ('11111111-0000-4000-8000-000000000035', 'Jeera Rice', 'Basmati rice tempered with cumin.', 'Rice', 6000, 'menu', true, 1),
  -- source: menu (Rs 60)
  ('11111111-0000-4000-8000-000000000035', 'Ghee Rice', 'Fragrant rice cooked in ghee with whole spices.', 'Rice', 6000, 'menu', true, 1),
  -- source: estimate (midpoint of the published Rs 160-170 range)
  ('11111111-0000-4000-8000-000000000035', 'Egg 65', 'Fried egg pieces tossed with chilli and curry leaves.', 'Starter', 16500, 'estimate', false, 3),
  -- source: estimate (midpoint of the published Rs 160-170 range)
  ('11111111-0000-4000-8000-000000000035', 'Egg Chilli', 'Boiled eggs fried and tossed in chilli sauce.', 'Starter', 16500, 'estimate', false, 3),
  -- source: estimate (midpoint of the published Rs 160-170 range)
  ('11111111-0000-4000-8000-000000000035', 'Egg Manchurian', 'Egg fritters in a tangy Manchurian sauce.', 'Starter', 16500, 'estimate', false, 2),
  -- source: menu (Rs 180)
  ('11111111-0000-4000-8000-000000000035', 'Seekh Kabab (half)', 'Minced chicken skewers grilled in the tandoor.', 'Starter', 18000, 'menu', false, 2),
  -- source: menu (Rs 180)
  ('11111111-0000-4000-8000-000000000035', 'Tangdi Kabab (half)', 'Chicken drumsticks marinated and roasted in the tandoor.', 'Starter', 18000, 'menu', false, 2),
  -- source: menu (Rs 180)
  ('11111111-0000-4000-8000-000000000035', 'Kalmi Kabab (half)', 'Creamy marinated chicken legs from the tandoor.', 'Starter', 18000, 'menu', false, 2),
  -- source: estimate (midpoint of the published Rs 200-240 range)
  ('11111111-0000-4000-8000-000000000035', 'Chicken Tikka', 'Boneless chicken in spiced yoghurt, char-grilled.', 'Starter', 22000, 'estimate', false, 2),
  -- source: estimate (midpoint of the published Rs 200-240 range)
  ('11111111-0000-4000-8000-000000000035', 'Chicken Malai Tikka', 'Boneless chicken in a mild cream and cashew marinade.', 'Starter', 22000, 'estimate', false, 1),
  -- source: estimate (midpoint of the published Rs 200-240 range)
  ('11111111-0000-4000-8000-000000000035', 'Chicken Reshmi Tikka', 'Silky boneless chicken kabab with cream and herbs.', 'Starter', 22000, 'estimate', false, 1),
  -- source: menu (Rs 200)
  ('11111111-0000-4000-8000-000000000035', 'Hyderabadi Chicken Dum Biryani', 'Slow-cooked basmati and chicken with saffron and mint.', 'Rice', 20000, 'menu', false, 2),
  -- source: menu (Rs 250)
  ('11111111-0000-4000-8000-000000000035', 'Tandoori Chicken (half)', 'Half chicken marinated in yoghurt and spices, roasted in the tandoor.', 'Main', 25000, 'menu', false, 2),
  -- source: menu (Rs 480)
  ('11111111-0000-4000-8000-000000000035', 'Tandoori Chicken (full)', 'Whole chicken marinated in yoghurt and spices, roasted in the tandoor.', 'Main', 48000, 'menu', false, 2),
  -- source: estimate (Rs 240; not on the published menu, needs confirmation)
  ('11111111-0000-4000-8000-000000000035', 'Gongura Chicken Biryani', 'Chicken biryani layered with tangy gongura leaves.', 'Rice', 24000, 'estimate', false, 3);

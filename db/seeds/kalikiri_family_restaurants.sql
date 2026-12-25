-- Kalikiri, third pass (prices in paise). Applied to the database; kept here for reference.
-- Adds two unverified restaurants and two Swagath dishes. Nothing existing is changed or removed.
-- Left out: FFC and KFC (no verified Kalikiri storefront or menu), Sana Fried Chicken (no published
-- item prices), Chai Club (drinks only, no prices), and Swagath's Andhra Pepper Chicken (dry): no listed price.

-- Both restaurants are unverified and get no menu items yet: no item prices are published.
-- The table has no delivery_time_min column; the delivery time is stored in prep_minutes (20 to 40).
insert into public.restaurants (id, name, description, cuisine, location_area, address, image_url, delivery_fee_paise, prep_minutes, is_verified, is_active) values
  ('11111111-0000-4000-8000-000000000036', 'Romantic Family Restaurant', 'Family dining with Indo-Chinese and Mughlai dishes (unverified).', 'Indian', 'Kalikiri', 'Kalikiri', '/images/restaurants/romantic-family-restaurant.jpg', 4900, 35, false, true),
  ('11111111-0000-4000-8000-000000000037', 'Dreams Family Restaurant', 'Highway-side family counter with biryani, egg parota and chicken dishes (unverified).', 'Andhra', 'Kalikiri', 'Kalikiri', '/images/restaurants/dreams-family-restaurant.jpg', 3900, 30, false, true);

-- Swagath Multicuisine Restaurant A/C (existing row ...035)
insert into public.menu_items (restaurant_id, name, description, category, price_paise, price_source, is_veg, spice_level) values
  -- Listed price ₹260 on Google listing, not the Kalikiri menu.
  ('11111111-0000-4000-8000-000000000035', 'Kalmi Biryani', 'Basmati biryani served with tandoor-roasted kalmi chicken legs.', 'Rice', 26000, 'estimate', false, 2),
  -- Listed price ₹300 on Google listing.
  ('11111111-0000-4000-8000-000000000035', 'Mutton Kalimirchi', 'Mutton cooked in a creamy black pepper gravy.', 'Main', 30000, 'estimate', false, 2);

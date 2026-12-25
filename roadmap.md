# Foodaby roadmap

## Done
- Phase 1 — accounts with customer, restaurant and driver roles; restaurant and menu management; browsing, cart, checkout (pay on delivery); order tracking.
- Currency is INR stored as paise; cuisine filter is case-insensitive with one stored casing; 8 Indian demo restaurants.
- Andhra and Karnataka catalogues: 8 restaurants each (28 and 27 dishes), prices shown in whole rupees.

- Kalikiri fried chicken: Chicken Hub and Five Star Chicken visible, FFC/TFC/KFC hidden; restaurants have verified/active flags, dishes a price source.

- Kalikiri second pass: Swagath Multicuisine added (17 dishes), Chicken Hub regional prices (9 new, Chicken Tikka Roll now ₹120), Five Star new midpoints (3 new, 5 updated); new price source "regional_reference"; Kalikiri price floor lowered from ₹69 to ₹45.
- City tabs (All, Kalikiri) above the restaurant list, kept in the address as ?city=, also on /api/restaurants; Swagath's midpoint prices are tagged as estimates.

## Open
- Kalikiri prices need confirmation before release: Five Star Chicken (chain estimates), Chicken Hub (Piler outlet, not the Kalikiri counter), Swagath's range midpoints (Egg dishes ₹165, Tikkas ₹220, tagged estimate) and Gongura Chicken Biryani ₹240. Waits on: the user confirming counter prices.
- Chicken Hub's Mini Box, Medium Bucket, Apple Chicken, Honey Wings, Chicken Strips and Masala Fries, and the Kushka, Masala Nippat and Chegu Foods items, were never in the imported data, so there was nothing to keep. Waits on: the user sharing their prices.
- Two catalogue tests fail (8 Indian restaurants, 29 restaurants in total) until the restaurants that lived only in the original database are imported.
- Imported from GitHub: 17 restaurants (7 Indian, 5 Andhra, 5 Karnataka) and their dishes existed only in the original project's database, not in the code. Waits on: the user exporting the restaurants and menu_items tables from the original project.
- Existing accounts and orders from the original project were not imported. Waits on: the user sharing exports of profiles, user_roles, orders and order_items, or saying to skip.
- Photos for the hero and 12 demo restaurants were recreated because the originals were stored in the other project. Waits on: the user sending the original photos if they want them back.
- Five Star Chicken (Kalikiri) prices are standard outlet estimates. Waits on: confirmation for the Kalikiri branch.
- Phase 2 — driver assignment, live order updates, Stripe card payments in test mode (currency "inr"), reviews. Waits on: the user's Phase 2 request.
- Phase 3 — admin dashboard, analytics, notifications, deployment pipeline. Waits on: the user's Phase 3 request.
- The demo restaurants have no owner account, so orders placed with them stay "waiting". Waits on: the user deciding whether to keep, remove or hand them to a real account.

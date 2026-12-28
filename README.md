# Foodebe

Food delivery platform with customer, restaurant and driver accounts. Built with TanStack Start (React, Tailwind) on Lovable Cloud (Postgres, sign-in). It runs in Lovable's preview and is published from there; there is no Docker Compose setup.

## Run and test

```bash
bun install
bun run dev      # http://localhost:8080
bun run test     # unit tests (money, cuisine, order rules)
```

## What is here (Phase 1)

- Sign-up / sign-in on Lovable Auth's hosted pages (email, Google); each account then picks a role once (customer, restaurant, driver).
- Restaurants and menus: public browsing with search and cuisine filter; owners create, edit and delete their restaurant and dishes.
- Cart, checkout (pay on delivery) and order tracking; restaurants move orders through each status.
- `GET /api/restaurants?cuisine=Indian&q=` returns the public restaurant list as JSON (cuisine is case-insensitive).

## Rules worth knowing

- Money is INR in integer paise (`*_paise` columns); show it only with `formatINR` from `src/lib/money.ts`.
- Orders are created and moved only by the `place_order` and `update_order_status` database functions.
- Database changes live in `drizzle/migrations/`; demo data is in the first migration.



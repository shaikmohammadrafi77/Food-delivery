<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Stack is TanStack Start + Lovable Cloud (Postgres) with Lovable Auth for sign-in: imported from the goodfood-delivery GitHub repo, whose Supabase Auth code was replaced because this project's accounts live in Lovable Auth.
- Accounts are not in `auth.users`: user ids are plain uuids, and there is no sign-up trigger. A signed-in account picks its role once on `/onboarding` through the `choose_role` database function (never `admin`), which also creates its profile row; `SIGNUP_ROLES` in `src/lib/orders.ts` mirrors it.
- Orders are written only through the `place_order` and `update_order_status` database functions (no direct insert/update policies): prices and status transitions must be decided by the database, never the browser. `src/lib/orders.ts` mirrors the transition table for the UI; change both together.
- Roles live in `user_roles`; screens use `RoleGate`, data access is enforced by RLS.
- Public catalog reads go through server functions in `src/lib/catalog.*`; signed-in screens live under `src/routes/_authenticated/` and read with the browser client under RLS.
- Money is INR stored and computed as integer paise in `*_paise` columns (the `*_cents` columns are retired); display only through `formatINR` in `src/lib/money.ts`.
- Cuisine is stored in one casing by a database trigger (`normalize_cuisine`, mirrored by `src/lib/cuisine.ts`) and filtered case-insensitively.
- Restaurants hidden from customers use `is_active = false`, enforced by the read policies (owners still see their own) and mirrored in `src/lib/catalog.server.ts`; `is_verified`/`is_active` are locked for signed-in users by the `protect_restaurant_flags` trigger: visibility and verification must not depend on the browser.

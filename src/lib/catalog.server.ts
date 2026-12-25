import { createClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import { cuisineMatchPattern } from "@/lib/cuisine";

/** Read-only client for public catalog data; relies on the anon read policies. */
export function createPublicClient() {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Backend is not configured");
  return createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`)
          headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

const RESTAURANT_COLUMNS =
  "id, name, description, cuisine, address, image_url, delivery_fee_paise, prep_minutes, is_open, is_verified, location_area" as const;

/** Upper bound on one restaurant list response; well above the catalogue size so no cuisine is cut short. */
export const RESTAURANT_LIST_LIMIT = 200;

export interface RestaurantFilters {
  q: string;
  cuisine: string;
  /** Area the restaurant is in (location_area), such as "Kalikiri"; empty for every area. */
  city: string;
}

export async function fetchRestaurants(filters: RestaurantFilters) {
  const supabase = createPublicClient();
  let query = supabase
    .from("restaurants")
    .select(RESTAURANT_COLUMNS)
    .order("name")
    .order("id")
    .limit(RESTAURANT_LIST_LIMIT);
  // Case-insensitive exact match: "indian", "Indian" and "INDIAN" all find the same restaurants.
  const cuisine = cuisineMatchPattern(filters.cuisine);
  if (cuisine) query = query.ilike("cuisine", cuisine);
  // Same rule for the city: "kalikiri" and "Kalikiri" show the same restaurants.
  const city = cuisineMatchPattern(filters.city);
  if (city) query = query.ilike("location_area", city);
  const term = filters.q.replace(/[%_\\]/g, "").trim();
  if (term) query = query.ilike("name", `%${term}%`);

  const [list, cuisines] = await Promise.all([
    query,
    supabase.from("restaurants").select("cuisine, location_area").eq("is_active", true).limit(1000),
  ]);
  if (list.error) throw new Error("Could not load restaurants");
  if (cuisines.error) throw new Error("Could not load restaurants");
  return {
    restaurants: list.data,
    cuisines: [...new Set(cuisines.data.map((row) => row.cuisine))].sort(),
    cities: [
      ...new Set(cuisines.data.flatMap((row) => (row.location_area ? [row.location_area] : []))),
    ].sort(),
  };
}

export async function fetchRestaurant(id: string) {
  const supabase = createPublicClient();
  const [restaurant, items] = await Promise.all([
    supabase
      .from("restaurants")
      .select(RESTAURANT_COLUMNS)
      .eq("id", id)
      .eq("is_active", true)
      .maybeSingle(),
    supabase
      .from("menu_items")
      .select("id, name, description, category, price_paise, price_source, is_available, image_url")
      .eq("restaurant_id", id)
      .order("category")
      .order("name")
      .order("id")
      .limit(500),
  ]);
  if (restaurant.error || items.error) throw new Error("Could not load this restaurant");
  if (!restaurant.data) return null;
  return { restaurant: restaurant.data, items: items.data };
}

/** JSON list of restaurants for GET /api/restaurants?cuisine=&city=&q= (public, read-only catalog data). */
export async function restaurantsApiResponse(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams;
  const cuisine = params.get("cuisine") ?? "";
  const q = params.get("q") ?? "";
  const city = params.get("city") ?? "";
  if (cuisine.length > 40 || q.length > 80 || city.length > 80) {
    return Response.json({ error: "cuisine, city or q is too long" }, { status: 400 });
  }
  try {
    const { restaurants } = await fetchRestaurants({ q, cuisine, city });
    return Response.json({ count: restaurants.length, restaurants });
  } catch {
    return Response.json({ error: "Could not load restaurants" }, { status: 500 });
  }
}

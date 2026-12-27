import pool from "@/lib/db.server";
import { cuisineMatchPattern } from "@/lib/cuisine";
import type { RowDataPacket } from "mysql2";

const RESTAURANT_COLUMNS = `
  id, name, description, cuisine, address, image_url,
  delivery_fee_paise, prep_minutes, is_open, is_verified, location_area
`;

export const RESTAURANT_LIST_LIMIT = 200;

export interface RestaurantFilters {
  q: string;
  cuisine: string;
  city: string;
}

interface RestaurantRow extends RowDataPacket {
  id: string;
  name: string;
  cuisine: string;
  location_area: string | null;
}

interface CuisineRow extends RowDataPacket {
  cuisine: string;
  location_area: string | null;
}

export async function fetchRestaurants(filters: RestaurantFilters) {
  const conditions: string[] = ["is_active = TRUE"];
  const values: string[] = [];

  const cuisine = cuisineMatchPattern(filters.cuisine);
  if (cuisine) {
    conditions.push("cuisine LIKE ?");
    values.push(cuisine.replace(/%/g, "\\%").replace(/_/g, "\\_"));
  }

  const city = cuisineMatchPattern(filters.city);
  if (city) {
    conditions.push("location_area LIKE ?");
    values.push(city.replace(/%/g, "\\%").replace(/_/g, "\\_"));
  }

  const term = filters.q.replace(/[%_\\]/g, "").trim();
  if (term) {
    conditions.push("name LIKE ?");
    values.push(`%${term}%`);
  }

  const [list] = await pool.execute<RestaurantRow[]>(
    `SELECT ${RESTAURANT_COLUMNS}
     FROM restaurants
     WHERE ${conditions.join(" AND ")}
     ORDER BY name, id
     LIMIT ${RESTAURANT_LIST_LIMIT}`,
    values,
  );

  const [cuisines] = await pool.execute<CuisineRow[]>(
    `SELECT DISTINCT cuisine, location_area
     FROM restaurants
     WHERE is_active = TRUE
     LIMIT 1000`,
  );

  return {
    restaurants: list,
    cuisines: [...new Set(cuisines.map((row) => row.cuisine))].sort((a, b) => a.localeCompare(b)),
    cities: [
      ...new Set(cuisines.flatMap((row) => (row.location_area ? [row.location_area] : []))),
    ].sort((a, b) => a.localeCompare(b)),
  };
}

export async function fetchRestaurant(id: string) {
  const [restaurants] = await pool.execute<RestaurantRow[]>(
    `SELECT ${RESTAURANT_COLUMNS}
     FROM restaurants
     WHERE id = ? AND is_active = TRUE
     LIMIT 1`,
    [id],
  );

  if (!restaurants.length) return null;

  const [items] = await pool.execute<RowDataPacket[]>(
    `SELECT id, name, description, category, price_paise,
            price_source, is_available, image_url
     FROM menu_items
     WHERE restaurant_id = ?
     ORDER BY category, name, id
     LIMIT 500`,
    [id],
  );

  return { restaurant: restaurants[0], items };
}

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
  } catch (error) {
    console.error("MySQL restaurant catalog error:", error);
    return Response.json({ error: "Could not load restaurants" }, { status: 500 });
  }
}

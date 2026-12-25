import { beforeAll, describe, expect, it } from "vitest";

import {
  createPublicClient,
  RESTAURANT_LIST_LIMIT,
  restaurantsApiResponse,
} from "@/lib/catalog.server";

// Runs the GET /api/restaurants handler against the project's database (public, read-only catalog data).
interface ApiBody {
  count: number;
  restaurants: { name: string; cuisine: string; delivery_fee_paise: number }[];
}

async function get(query: string): Promise<ApiBody> {
  const response = await restaurantsApiResponse(
    new Request(`http://localhost/api/restaurants${query}`),
  );
  expect(response.status).toBe(200);
  return (await response.json()) as ApiBody;
}

const names = (body: ApiBody) => body.restaurants.map((restaurant) => restaurant.name).sort();

describe("GET /api/restaurants cuisine filter", () => {
  beforeAll(() => {
    process.env["SUPABASE_URL"] ??= import.meta.env["VITE_SUPABASE_URL"];
    process.env["SUPABASE_PUBLISHABLE_KEY"] ??= import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
  });

  it("returns all 12 Andhra restaurants", async () => {
    const body = await get("?cuisine=Andhra");
    expect(body.count).toBe(12);
    expect(new Set(body.restaurants.map((restaurant) => restaurant.cuisine))).toEqual(
      new Set(["Andhra"]),
    );
    expect(names(body)).toEqual(
      expect.arrayContaining(["Godavari Ruchulu", "Charminar Dum Biryani"]),
    );
  });

  it("returns at least 8 Karnataka restaurants", async () => {
    const body = await get("?cuisine=Karnataka");
    expect(body.count).toBeGreaterThanOrEqual(8);
    expect(new Set(body.restaurants.map((restaurant) => restaurant.cuisine))).toEqual(
      new Set(["Karnataka"]),
    );
    expect(names(body)).toEqual(
      expect.arrayContaining(["Mysuru Tiffin Room", "Chamundi Dosa Cafe"]),
    );
  });

  it("ignores the casing of the cuisine", async () => {
    expect(names(await get("?cuisine=karnataka"))).toEqual(names(await get("?cuisine=KARNATAKA")));
    expect(names(await get("?cuisine=andhra"))).toEqual(names(await get("?cuisine=Andhra")));
  });

  it("does not cut the full list short", async () => {
    expect(RESTAURANT_LIST_LIMIT).toBeGreaterThanOrEqual(50);
    expect((await get("")).count).toBeGreaterThanOrEqual(27);
  });

  it("still returns every Indian restaurant and nothing else", async () => {
    const body = await get("?cuisine=indian");
    expect(body.count).toBe(2);
    expect(new Set(body.restaurants.map((restaurant) => restaurant.cuisine))).toEqual(
      new Set(["Indian"]),
    );
    expect(names(body)).toEqual(["Romantic Family Restaurant", "Saffron House"]);
  });

  it("charges delivery in whole paise", async () => {
    const body = await get("?cuisine=Andhra");
    for (const restaurant of body.restaurants) {
      expect(Number.isInteger(restaurant.delivery_fee_paise)).toBe(true);
      expect([3900, 4900]).toContain(restaurant.delivery_fee_paise);
    }
  });
});

/** Price range for Kalikiri dishes. The floor was lowered from 6900 to 4500 paise for Rs 45-60 items. */
const KALIKIRI_MIN_PRICE_PAISE = 4500;
const KALIKIRI_MAX_PRICE_PAISE = 60000;

describe("GET /api/restaurants city filter", () => {
  beforeAll(() => {
    process.env["SUPABASE_URL"] ??= import.meta.env["VITE_SUPABASE_URL"];
    process.env["SUPABASE_PUBLISHABLE_KEY"] ??= import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
  });

  const KALIKIRI_ANDHRA = [
    "Chicken Hub",
    "Dreams Family Restaurant",
    "Five Star Chicken",
    "Swagath Multicuisine Restaurant A/C",
  ];
  const KALIKIRI = [...KALIKIRI_ANDHRA, "Romantic Family Restaurant"].sort();

  it("returns only the Kalikiri restaurants for cuisine=Andhra&city=Kalikiri", async () => {
    expect(names(await get("?cuisine=Andhra&city=Kalikiri"))).toEqual(KALIKIRI_ANDHRA);
  });

  it("returns all five Kalikiri restaurants for city=Kalikiri", async () => {
    expect(names(await get("?city=Kalikiri"))).toEqual(KALIKIRI);
  });

  it("ignores the casing of the city", async () => {
    expect(names(await get("?city=kalikiri"))).toEqual(KALIKIRI);
  });

  it("works together with the cuisine filter", async () => {
    expect((await get("?cuisine=Karnataka&city=Kalikiri")).count).toBe(0);
  });

  it("shows every city when no city is given", async () => {
    const all = names(await get("?cuisine=Andhra"));
    expect(all).toEqual(expect.arrayContaining([...KALIKIRI_ANDHRA, "Godavari Ruchulu"]));
  });
});

describe("Kalikiri restaurants", () => {
  const priceClient = () => {
    process.env["SUPABASE_URL"] ??= import.meta.env["VITE_SUPABASE_URL"];
    process.env["SUPABASE_PUBLISHABLE_KEY"] ??= import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
    return createPublicClient();
  };

  async function kalikiri() {
    const { data, error } = await priceClient()
      .from("restaurants")
      .select("id, name, is_verified, menu_items(name, price_paise, price_source, is_veg)")
      .eq("location_area", "Kalikiri");
    expect(error).toBeNull();
    return data ?? [];
  }

  it("lists Chicken Hub and Swagath (verified) and Five Star Chicken (unverified) under Andhra", async () => {
    // The list does not hide unverified restaurants: Five Star Chicken is included and flagged instead.
    const body = await get("?cuisine=Andhra");
    expect(names(body)).toEqual(
      expect.arrayContaining([
        "Chicken Hub",
        "Five Star Chicken",
        "Swagath Multicuisine Restaurant A/C",
        "Godavari Ruchulu",
      ]),
    );
    const flags = Object.fromEntries(
      (await kalikiri()).map((restaurant) => [restaurant.name, restaurant.is_verified]),
    );
    expect(flags).toEqual({
      "Chicken Hub": true,
      "Dreams Family Restaurant": false,
      "Five Star Chicken": false,
      "Romantic Family Restaurant": false,
      "Swagath Multicuisine Restaurant A/C": true,
    });
  });

  it("adds the two unverified family restaurants without a menu", async () => {
    const rows = await kalikiri();
    for (const name of ["Romantic Family Restaurant", "Dreams Family Restaurant"])
      expect(rows.find((row) => row.name === name)?.menu_items, name).toEqual([]);
  });

  it("adds Swagath's two listed-price dishes as estimates and skips the unpriced one", async () => {
    const swagath = (await kalikiri()).find(
      (row) => row.name === "Swagath Multicuisine Restaurant A/C",
    );
    const dish = (name: string) => swagath?.menu_items.filter((item) => item.name === name);
    expect(dish("Kalmi Biryani")).toEqual([
      { name: "Kalmi Biryani", price_paise: 26000, price_source: "estimate", is_veg: false },
    ]);
    expect(dish("Mutton Kalimirchi")).toEqual([
      { name: "Mutton Kalimirchi", price_paise: 30000, price_source: "estimate", is_veg: false },
    ]);
    expect(swagath?.menu_items.some((item) => /pepper chicken/i.test(item.name))).toBe(false);
    expect(swagath?.menu_items).toHaveLength(19);
  });

  it("hides the restaurants without published prices", async () => {
    const shown = names(await get("?cuisine=Andhra"));
    for (const hidden of ["FFC", "TFC", "KFC", "Sana Fried Chicken"])
      expect(shown).not.toContain(hidden);
  });

  const price = async (restaurantName: string, itemName: string) => {
    const restaurant = (await kalikiri()).find((row) => row.name === restaurantName);
    return restaurant?.menu_items
      .filter((item) => item.name === itemName)
      .map((item) => item.price_paise);
  };

  it("prices Swagath's Tandoori Chicken (full) at 48000 paise", async () => {
    expect(await price("Swagath Multicuisine Restaurant A/C", "Tandoori Chicken (full)")).toEqual([
      48000,
    ]);
  });

  it("prices Chicken Hub's Hot & Crispy Combo at 24900 paise", async () => {
    expect(await price("Chicken Hub", "Hot & Crispy Chicken (2 pcs) Combo")).toEqual([24900]);
  });

  it("replaces the earlier Chicken Tikka Roll and Hot Wings prices instead of duplicating them", async () => {
    expect(await price("Chicken Hub", "Chicken Tikka Roll")).toEqual([12000]);
    expect(await price("Chicken Hub", "Hot Wings (7 pcs)")).toEqual([19900]);
  });

  it("tags Chicken Hub's Piler prices as regional references, not menu prices", async () => {
    const hub = (await kalikiri()).find((restaurant) => restaurant.name === "Chicken Hub");
    const sources = new Set(hub?.menu_items.map((item) => item.price_source));
    expect(sources).toEqual(new Set(["regional_reference", "estimate"]));
  });

  it("tags Swagath's range midpoints as estimates and its fixed prices as menu prices", async () => {
    const swagath = (await kalikiri()).find(
      (row) => row.name === "Swagath Multicuisine Restaurant A/C",
    );
    const source = (name: string) =>
      swagath?.menu_items.find((item) => item.name === name)?.price_source;
    for (const name of [
      "Egg 65",
      "Egg Chilli",
      "Egg Manchurian",
      "Chicken Tikka",
      "Chicken Malai Tikka",
      "Chicken Reshmi Tikka",
    ])
      expect(source(name), name).toBe("estimate");
    expect(source("Tandoori Chicken (full)")).toBe("menu");
    expect(source("Veg Fried Rice")).toBe("menu");
  });

  it("keeps every Kalikiri price between 4500 and 60000 paise, with its source recorded", async () => {
    const items = (await kalikiri()).flatMap((restaurant) => restaurant.menu_items);
    expect(items.length).toBeGreaterThanOrEqual(44);
    for (const item of items) {
      expect(item.price_paise).toBeGreaterThanOrEqual(KALIKIRI_MIN_PRICE_PAISE);
      expect(item.price_paise).toBeLessThanOrEqual(KALIKIRI_MAX_PRICE_PAISE);
      expect(["menu", "regional_reference", "estimate", "review"]).toContain(item.price_source);
    }
  });

  it("marks every chicken and egg dish as non-veg", async () => {
    const items = (await kalikiri()).flatMap((restaurant) => restaurant.menu_items);
    for (const item of items) {
      if (/chicken|egg|kabab|wings|bucket|krisper|tikka/i.test(item.name))
        expect(item.is_veg, item.name).toBe(false);
    }
    const veg = [...new Set(items.filter((item) => item.is_veg).map((item) => item.name))].sort();
    expect(veg).toEqual([
      "Aloo Roll",
      "Cheese Roll",
      "Ghee Rice",
      "Gobi Rice",
      "Jeera Rice",
      "Masala Fries",
      "Paneer Roll",
      "Veg Fried Rice",
      "Veg Roll",
    ]);
  });
});

import { describe, expect, it } from "vitest";
import type { RowDataPacket } from "mysql2";

import pool from "@/lib/db.server";
import {
  RESTAURANT_LIST_LIMIT,
  restaurantsApiResponse,
} from "@/lib/catalog.server";

interface ApiBody {
  count: number;
  restaurants: {
    name: string;
    cuisine: string;
    delivery_fee_paise: number;
  }[];
}

interface RestaurantRow extends RowDataPacket {
  id: string;
  name: string;
  is_verified: number;
}

interface MenuItemRow extends RowDataPacket {
  name: string;
  price_paise: number;
  price_source: string | null;
  is_veg: number | null;
}

async function get(query: string): Promise<ApiBody> {
  const response = await restaurantsApiResponse(
    new Request(`http://localhost/api/restaurants${query}`),
  );
  expect(response.status).toBe(200);
  return (await response.json()) as ApiBody;
}

const names = (body: ApiBody) =>
  body.restaurants.map((restaurant) => restaurant.name).sort();

describe("GET /api/restaurants cuisine filter", () => {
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
    expect(names(await get("?cuisine=karnataka"))).toEqual(
      names(await get("?cuisine=KARNATAKA")),
    );
    expect(names(await get("?cuisine=andhra"))).toEqual(
      names(await get("?cuisine=Andhra")),
    );
  });

  it("does not cut the full list short", async () => {
    expect(RESTAURANT_LIST_LIMIT).toBeGreaterThanOrEqual(50);
    expect((await get("")).count).toBe(28);
  });

  it("still returns every Indian restaurant and nothing else", async () => {
    const body = await get("?cuisine=indian");
    expect(body.count).toBe(3);
    expect(new Set(body.restaurants.map((restaurant) => restaurant.cuisine))).toEqual(
      new Set(["Indian"]),
    );
    expect(names(body)).toEqual([
      "Romantic Family Restaurant",
      "Ruchi Restaurant",
      "Saffron House",
    ]);
  });

  it("charges delivery in whole paise", async () => {
    const body = await get("?cuisine=Andhra");
    for (const restaurant of body.restaurants) {
      expect(Number.isInteger(restaurant.delivery_fee_paise)).toBe(true);
      expect([3900, 4900]).toContain(restaurant.delivery_fee_paise);
    }
  });
});

describe("GET /api/restaurants city filter", () => {
  const KALIKIRI_ANDHRA = [
    "Dharani Hotel",
    "Dreams Family Restaurant",
    "Swagath Multicuisine Restaurant A/C",
    "TFC Fried Chicken",
  ];

  const KALIKIRI = [
    ...KALIKIRI_ANDHRA,
    "Romantic Family Restaurant",
    "Ruchi Restaurant",
  ].sort();

  it("returns only the Kalikiri restaurants for cuisine=Andhra&city=Kalikiri", async () => {
    expect(names(await get("?cuisine=Andhra&city=Kalikiri"))).toEqual(
      KALIKIRI_ANDHRA,
    );
  });

  it("returns all six Kalikiri restaurants for city=Kalikiri", async () => {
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
    expect(all).toEqual(
      expect.arrayContaining([...KALIKIRI_ANDHRA, "Godavari Ruchulu"]),
    );
  });
});

const KALIKIRI_MIN_PRICE_PAISE = 4500;
const KALIKIRI_MAX_PRICE_PAISE = 60000;

async function kalikiri() {
  const [restaurants] = await pool.execute<RestaurantRow[]>(
    `SELECT id, name, is_verified
     FROM restaurants
     WHERE location_area = ?
     ORDER BY name`,
    ["Kalikiri"],
  );

  return Promise.all(
    restaurants.map(async (restaurant) => {
      const [menuItems] = await pool.execute<MenuItemRow[]>(
        `SELECT name, price_paise, price_source, is_veg
         FROM menu_items
         WHERE restaurant_id = ?
         ORDER BY name`,
        [restaurant.id],
      );

      return {
        ...restaurant,
        is_verified: Boolean(restaurant.is_verified),
        menu_items: menuItems.map((item) => ({
          ...item,
          is_veg: item.is_veg === null ? null : Boolean(item.is_veg),
        })),
      };
    }),
  );
}

describe("Kalikiri restaurants", () => {
  const UNVERIFIED = [
    "Dharani Hotel",
    "Dreams Family Restaurant",
    "Romantic Family Restaurant",
    "Ruchi Restaurant",
    "TFC Fried Chicken",
  ];

  it("lists Swagath as verified and the other five Kalikiri restaurants as unverified", async () => {
    const flags = Object.fromEntries(
      (await kalikiri()).map((restaurant) => [
        restaurant.name,
        restaurant.is_verified,
      ]),
    );

    expect(flags).toEqual({
      ...Object.fromEntries(UNVERIFIED.map((name) => [name, false])),
      "Swagath Multicuisine Restaurant A/C": true,
    });
  });

  it("gives the five unverified restaurants no menu", async () => {
    const rows = await kalikiri();

    for (const name of UNVERIFIED) {
      expect(
        rows.find((row) => row.name === name)?.menu_items,
        name,
      ).toEqual([]);
    }
  });

  it("adds Swagath's two listed-price dishes as estimates and skips the unpriced one", async () => {
    const swagath = (await kalikiri()).find(
      (row) => row.name === "Swagath Multicuisine Restaurant A/C",
    );

    const dish = (name: string) =>
      swagath?.menu_items
        .filter((item) => item.name === name)
        .map((item) => ({
          name: item.name,
          price_paise: item.price_paise,
          price_source: item.price_source,
          is_veg: item.is_veg,
        }));

    expect(dish("Kalmi Biryani")).toEqual([
      {
        name: "Kalmi Biryani",
        price_paise: 26000,
        price_source: "estimate",
        is_veg: false,
      },
    ]);

    expect(dish("Mutton Kalimirchi")).toEqual([
      {
        name: "Mutton Kalimirchi",
        price_paise: 30000,
        price_source: "estimate",
        is_veg: false,
      },
    ]);

    expect(
      swagath?.menu_items.some((item) => /pepper chicken/i.test(item.name)),
    ).toBe(false);

    expect(swagath?.menu_items).toHaveLength(19);
  });

  it("does not list the removed or skipped restaurants", async () => {
    const shown = names(await get(""));

    for (const hidden of [
      "Chicken Hub",
      "Five Star Chicken",
      "FFC",
      "TFC",
      "KFC",
      "Sana Fried Chicken",
      "Lickees",
      "Chai Club",
      "Hotel Nandini",
      "Bismillah Tiffin Center",
    ]) {
      expect(shown).not.toContain(hidden);
    }
  });

  const price = async (restaurantName: string, itemName: string) => {
    const restaurant = (await kalikiri()).find(
      (row) => row.name === restaurantName,
    );

    return restaurant?.menu_items
      .filter((item) => item.name === itemName)
      .map((item) => item.price_paise);
  };

  it("prices Swagath's Tandoori Chicken (full) at 48000 paise", async () => {
    expect(
      await price(
        "Swagath Multicuisine Restaurant A/C",
        "Tandoori Chicken (full)",
      ),
    ).toEqual([48000]);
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
    ]) {
      expect(source(name), name).toBe("estimate");
    }

    expect(source("Tandoori Chicken (full)")).toBe("menu");
    expect(source("Veg Fried Rice")).toBe("menu");
  });

  it("keeps every Kalikiri price between 4500 and 60000 paise, with its source recorded", async () => {
    const items = (await kalikiri()).flatMap(
      (restaurant) => restaurant.menu_items,
    );

    expect(items).toHaveLength(19);

    for (const item of items) {
      expect(item.price_paise).toBeGreaterThanOrEqual(
        KALIKIRI_MIN_PRICE_PAISE,
      );
      expect(item.price_paise).toBeLessThanOrEqual(
        KALIKIRI_MAX_PRICE_PAISE,
      );
      expect(["menu", "estimate"]).toContain(item.price_source);
    }
  });

  it("marks every chicken and egg dish as non-veg", async () => {
    const items = (await kalikiri()).flatMap(
      (restaurant) => restaurant.menu_items,
    );

    for (const item of items) {
      if (/chicken|egg|kabab|wings|bucket|krisper|tikka/i.test(item.name)) {
        expect(item.is_veg, item.name).toBe(false);
      }
    }

    const veg = [
      ...new Set(
        items
          .filter((item) => item.is_veg)
          .map((item) => item.name),
      ),
    ].sort();

    expect(veg).toEqual([
      "Ghee Rice",
      "Gobi Rice",
      "Jeera Rice",
      "Veg Fried Rice",
    ]);
  });
});

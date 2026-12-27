import { createClient } from "@supabase/supabase-js";
import mysql from "mysql2/promise";

const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!);

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  connectionLimit: 5,
});

async function fetchAll(table: "restaurants" | "menu_items") {
  const rows: Record<string, unknown>[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await supabase
      .from(table)
      .select("*")
      .range(offset, offset + 499);

    if (error) throw new Error(`${table}: ${error.message}`);
    rows.push(...((data || []) as Record<string, unknown>[]));
    if (!data || data.length < 500) break;
  }
  return rows;
}

async function main() {
  const restaurants = await fetchAll("restaurants");
  const items = await fetchAll("menu_items");

  console.log(`Source: ${restaurants.length} restaurants, ${items.length} menu items`);

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    for (const r of restaurants) {
      await connection.execute(
        `INSERT INTO restaurants
        (id, owner_id, name, description, cuisine, address, image_url,
         delivery_fee_cents, delivery_fee_paise, prep_minutes, is_open,
         location_area, is_verified, is_active, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
        owner_id=VALUES(owner_id), name=VALUES(name),
        description=VALUES(description), cuisine=VALUES(cuisine),
        address=VALUES(address), image_url=VALUES(image_url),
        delivery_fee_cents=VALUES(delivery_fee_cents),
        delivery_fee_paise=VALUES(delivery_fee_paise),
        prep_minutes=VALUES(prep_minutes), is_open=VALUES(is_open),
        location_area=VALUES(location_area), is_verified=VALUES(is_verified),
        is_active=VALUES(is_active), updated_at=VALUES(updated_at)`,
        [
          r.id,
          r.owner_id,
          r.name,
          r.description,
          r.cuisine,
          r.address,
          r.image_url,
          r.delivery_fee_cents ?? 299,
          r.delivery_fee_paise ?? 4900,
          r.prep_minutes ?? 30,
          r.is_open ?? true,
          r.location_area,
          r.is_verified ?? true,
          r.is_active ?? true,
          r.created_at,
          r.updated_at,
        ],
      );
    }

    for (const m of items) {
      await connection.execute(
        `INSERT INTO menu_items
        (id, restaurant_id, name, description, category, price_cents,
         price_paise, is_available, is_veg, spice_level, image_url,
         price_source, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
        restaurant_id=VALUES(restaurant_id), name=VALUES(name),
        description=VALUES(description), category=VALUES(category),
        price_cents=VALUES(price_cents), price_paise=VALUES(price_paise),
        is_available=VALUES(is_available), is_veg=VALUES(is_veg),
        spice_level=VALUES(spice_level), image_url=VALUES(image_url),
        price_source=VALUES(price_source), updated_at=VALUES(updated_at)`,
        [
          m.id,
          m.restaurant_id,
          m.name,
          m.description,
          m.category,
          m.price_cents ?? 0,
          m.price_paise ?? 100,
          m.is_available ?? true,
          m.is_veg,
          m.spice_level,
          m.image_url,
          m.price_source,
          m.created_at,
          m.updated_at,
        ],
      );
    }

    await connection.commit();
    console.log("SUCCESS: Catalog migration completed.");
    console.log(`Migrated ${restaurants.length} restaurants and ${items.length} menu items.`);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error("Migration failed:", error.message);
  process.exitCode = 1;
});

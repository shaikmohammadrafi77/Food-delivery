import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { RowDataPacket } from "mysql2";

import db from "./db.server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getCheckoutProfile = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [rows] = await db.execute<RowDataPacket[]>(
      "SELECT full_name, phone FROM profiles WHERE id = ? LIMIT 1",
      [context.userId],
    );

    const profile = rows[0];
    return profile
      ? { full_name: String(profile.full_name), phone: String(profile.phone) }
      : null;
  });

const orderInput = z.object({
  restaurantId: z.string().uuid(),
  items: z.array(
    z.object({
      menuItemId: z.string().uuid(),
      quantity: z.number().int().min(1).max(20),
    }),
  ).min(1).max(50),
  name: z.string().trim().min(1).max(120),
  phone: z.string().trim().min(5).max(30),
  address: z.string().trim().min(5).max(300),
  notes: z.string().trim().max(500).default(""),
}).superRefine((value, ctx) => {
  const ids = value.items.map((item) => item.menuItemId);
  if (new Set(ids).size !== ids.length) {
    ctx.addIssue({
      code: "custom",
      message: "Duplicate menu items are not allowed",
      path: ["items"],
    });
  }
});

export const createCustomerOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => orderInput.parse(data))
  .handler(async ({ context, data }) => {
    const userId = context.userId;
    if (!userId) throw new Error("Unauthorized");

    const connection = await db.getConnection();

    try {
      await connection.beginTransaction();

      const [restaurantRows] = await connection.execute<RowDataPacket[]>(
        `SELECT id, delivery_fee_paise, is_open, is_active
         FROM restaurants WHERE id = ? FOR UPDATE`,
        [data.restaurantId],
      );

      const restaurant = restaurantRows[0];
      if (!restaurant || !restaurant.is_active || !restaurant.is_open) {
        throw new Error("This restaurant is currently unavailable");
      }

      const itemIds = data.items.map((item) => item.menuItemId);
      const placeholders = itemIds.map(() => "?").join(",");

      const [menuRows] = await connection.execute<RowDataPacket[]>(
        `SELECT id, restaurant_id, name, price_paise, is_available
         FROM menu_items WHERE id IN (${placeholders}) FOR UPDATE`,
        itemIds,
      );

      if (menuRows.length !== itemIds.length) {
        throw new Error("One or more menu items no longer exist");
      }

      const menuById = new Map(
        menuRows.map((item) => [String(item.id), item]),
      );

      let subtotalPaise = 0;

      for (const requested of data.items) {
        const item = menuById.get(requested.menuItemId);
        if (
          !item ||
          String(item.restaurant_id) !== data.restaurantId ||
          !item.is_available
        ) {
          throw new Error("A selected menu item is unavailable");
        }

        const price = Number(item.price_paise);
        if (!Number.isSafeInteger(price) || price < 0) {
          throw new Error("Invalid menu item price");
        }

        subtotalPaise += price * requested.quantity;
      }

      const deliveryFeePaise = Number(restaurant.delivery_fee_paise);
      const totalPaise = subtotalPaise + deliveryFeePaise;

      if (
        !Number.isSafeInteger(subtotalPaise) ||
        !Number.isSafeInteger(totalPaise)
      ) {
        throw new Error("Order total is invalid");
      }

      const orderId = crypto.randomUUID();

      await connection.execute(
        `INSERT INTO orders
         (id, customer_id, restaurant_id, status,
          subtotal_cents, delivery_fee_cents, total_cents,
          subtotal_paise, delivery_fee_paise, total_paise,
          customer_name, customer_phone, delivery_address, notes)
         VALUES (?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          orderId,
          userId,
          data.restaurantId,
          Math.round(subtotalPaise / 100),
          Math.round(deliveryFeePaise / 100),
          Math.round(totalPaise / 100),
          subtotalPaise,
          deliveryFeePaise,
          totalPaise,
          data.name,
          data.phone,
          data.address,
          data.notes,
        ],
      );

      for (const requested of data.items) {
        const item = menuById.get(requested.menuItemId)!;
        const pricePaise = Number(item.price_paise);

        await connection.execute(
          `INSERT INTO order_items
           (id, order_id, menu_item_id, name,
            unit_price_cents, unit_price_paise, quantity)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            crypto.randomUUID(),
            orderId,
            requested.menuItemId,
            String(item.name),
            Math.round(pricePaise / 100),
            pricePaise,
            requested.quantity,
          ],
        );
      }

      await connection.execute(
        `INSERT INTO profiles (id, full_name, phone)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE
           full_name = VALUES(full_name),
           phone = VALUES(phone)`,
        [userId, data.name, data.phone],
      );

      await connection.commit();
      return orderId;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  });

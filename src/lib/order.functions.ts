import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { RowDataPacket } from "mysql2";

import db from "./db.server";
import type { OrderStatus } from "./orders";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const orderIdSchema = z.object({
  orderId: z.string().uuid(),
});

function dateValue(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : String(value);
}

export const getMyOrders = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [rows] = await db.execute<RowDataPacket[]>(
      `SELECT o.id, o.status, o.total_paise, o.created_at,
              r.name AS restaurant_name
       FROM orders o
       LEFT JOIN restaurants r ON r.id = o.restaurant_id
       WHERE o.customer_id = ?
       ORDER BY o.created_at DESC, o.id
       LIMIT 50`,
      [context.userId],
    );

    return rows.map((row) => ({
      id: String(row.id),
      status: String(row.status) as OrderStatus,
      total_paise: Number(row.total_paise),
      created_at: dateValue(row.created_at),
      restaurants: row.restaurant_name
        ? { name: String(row.restaurant_name) }
        : null,
    }));
  });

export const getCustomerOrder = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => orderIdSchema.parse(data))
  .handler(async ({ context, data }) => {
    const [rows] = await db.execute<RowDataPacket[]>(
      `SELECT o.id, o.customer_id, o.status,
              o.subtotal_paise, o.delivery_fee_paise, o.total_paise,
              o.delivery_address, o.notes, o.created_at,
              r.name AS restaurant_name
       FROM orders o
       LEFT JOIN restaurants r ON r.id = o.restaurant_id
       WHERE o.id = ? AND o.customer_id = ?
       LIMIT 1`,
      [data.orderId, context.userId],
    );

    const row = rows[0];
    if (!row) return null;

    const [items] = await db.execute<RowDataPacket[]>(
      `SELECT id, name, unit_price_paise, quantity
       FROM order_items
       WHERE order_id = ?
       ORDER BY id`,
      [data.orderId],
    );

    return {
      id: String(row.id),
      customer_id: String(row.customer_id),
      status: String(row.status) as OrderStatus,
      subtotal_paise: Number(row.subtotal_paise),
      delivery_fee_paise: Number(row.delivery_fee_paise),
      total_paise: Number(row.total_paise),
      delivery_address: String(row.delivery_address),
      notes: String(row.notes ?? ""),
      created_at: dateValue(row.created_at),
      restaurants: row.restaurant_name
        ? { name: String(row.restaurant_name) }
        : null,
      order_items: items.map((item) => ({
        id: String(item.id),
        name: String(item.name),
        unit_price_paise: Number(item.unit_price_paise),
        quantity: Number(item.quantity),
      })),
    };
  });

export const cancelCustomerOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => orderIdSchema.parse(data))
  .handler(async ({ context, data }) => {
    const connection = await db.getConnection();

    try {
      await connection.beginTransaction();

      const [rows] = await connection.execute<RowDataPacket[]>(
        `SELECT status FROM orders
         WHERE id = ? AND customer_id = ?
         FOR UPDATE`,
        [data.orderId, context.userId],
      );

      const order = rows[0];
      if (!order) throw new Error("Order not found");

      if (String(order.status) !== "pending") {
        throw new Error("This order can no longer be cancelled");
      }

      await connection.execute(
        `UPDATE orders SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND customer_id = ?`,
        [data.orderId, context.userId],
      );

      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  });

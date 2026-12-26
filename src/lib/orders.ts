import type { Database } from "@/integrations/supabase/types";

export type OrderStatus = Database["public"]["Enums"]["order_status"];
export type AppRole = Database["public"]["Enums"]["app_role"];

/** Account types a person may pick for themselves; mirrors the database rule in choose_role. */
export const SIGNUP_ROLES = ["customer", "restaurant", "driver"] as const;
export type SignupRole = (typeof SIGNUP_ROLES)[number];

export function isSignupRole(value: string): value is SignupRole {
  return (SIGNUP_ROLES as readonly string[]).includes(value);
}

export const STATUS_LABELS: Record<OrderStatus, string> = {
  pending: "Waiting for the restaurant",
  accepted: "Accepted",
  preparing: "Being prepared",
  ready: "Ready for pickup",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

/** The steps a customer sees on the tracking screen, in order. */
export const TRACK_STEPS: readonly OrderStatus[] = [
  "pending",
  "accepted",
  "preparing",
  "ready",
  "out_for_delivery",
  "delivered",
];

const RESTAURANT_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ["accepted", "cancelled"],
  accepted: ["preparing", "cancelled"],
  preparing: ["ready"],
  ready: ["out_for_delivery"],
  out_for_delivery: ["delivered"],
  delivered: [],
  cancelled: [],
};

/** Mirrors the database rule in update_order_status: what a restaurant may move an order to. */
export function nextRestaurantStatuses(status: OrderStatus): readonly OrderStatus[] {
  return RESTAURANT_TRANSITIONS[status];
}

/** Customers may cancel only while the restaurant has not accepted yet. */
export function canCustomerCancel(status: OrderStatus): boolean {
  return status === "pending";
}

export function isActiveStatus(status: OrderStatus): boolean {
  return status !== "delivered" && status !== "cancelled";
}

export const RESTAURANT_ACTION_LABELS: Record<OrderStatus, string> = {
  pending: "Pending",
  accepted: "Accept order",
  preparing: "Start preparing",
  ready: "Mark ready",
  out_for_delivery: "Send out for delivery",
  delivered: "Mark delivered",
  cancelled: "Decline",
};

export const MAX_QUANTITY = 20;

export interface CartLine {
  menuItemId: string;
  name: string;
  pricePaise: number;
  quantity: number;
}

export function cartTotals(lines: readonly CartLine[], deliveryFeePaise: number) {
  const subtotalPaise = lines.reduce((sum, line) => sum + line.pricePaise * line.quantity, 0);
  const itemCount = lines.reduce((sum, line) => sum + line.quantity, 0);
  const feePaise = lines.length === 0 ? 0 : deliveryFeePaise;
  return {
    subtotalPaise,
    deliveryFeePaise: feePaise,
    totalPaise: subtotalPaise + feePaise,
    itemCount,
  };
}

export function homeForRole(role: AppRole | null): "/" | "/restaurant" | "/driver" {
  if (role === "restaurant") return "/restaurant";
  if (role === "driver") return "/driver";
  return "/";
}

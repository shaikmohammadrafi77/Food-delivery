import { describe, expect, it } from "vitest";

import { rupeesToPaise, formatINR } from "@/lib/money";
import {
  SIGNUP_ROLES,
  canCustomerCancel,
  cartTotals,
  isSignupRole,
  nextRestaurantStatuses,
} from "@/lib/orders";

describe("cart totals", () => {
  it("adds line prices times quantity plus the delivery fee", () => {
    const totals = cartTotals(
      [
        { menuItemId: "a", name: "Margherita", pricePaise: 42000, quantity: 2 },
        { menuItemId: "b", name: "Tiramisu", pricePaise: 22500, quantity: 1 },
      ],
      4900,
    );
    expect(totals).toEqual({
      subtotalPaise: 106500,
      deliveryFeePaise: 4900,
      totalPaise: 111400,
      itemCount: 3,
    });
  });

  it("charges no delivery fee on an empty cart", () => {
    expect(cartTotals([], 4900).totalPaise).toBe(0);
  });
});

describe("order status rules", () => {
  it("lets a restaurant accept or decline a pending order", () => {
    expect(nextRestaurantStatuses("pending")).toEqual(["accepted", "cancelled"]);
  });

  it("moves an order one step at a time until delivered", () => {
    expect(nextRestaurantStatuses("preparing")).toEqual(["ready"]);
    expect(nextRestaurantStatuses("ready")).toEqual(["out_for_delivery"]);
    expect(nextRestaurantStatuses("out_for_delivery")).toEqual(["delivered"]);
  });

  it("locks finished orders", () => {
    expect(nextRestaurantStatuses("delivered")).toEqual([]);
    expect(nextRestaurantStatuses("cancelled")).toEqual([]);
  });

  it("lets a customer cancel only before the restaurant accepts", () => {
    expect(canCustomerCancel("pending")).toBe(true);
    expect(canCustomerCancel("accepted")).toBe(false);
    expect(canCustomerCancel("delivered")).toBe(false);
  });
});

describe("rupee prices", () => {
  it("turns typed rupees into integer paise", () => {
    expect(rupeesToPaise("249")).toBe(24900);
    expect(rupeesToPaise("249.5")).toBe(24950);
    expect(rupeesToPaise("1,299.99")).toBe(129999);
  });

  it("rejects zero, negatives and text", () => {
    expect(rupeesToPaise("0")).toBeNull();
    expect(rupeesToPaise("-3")).toBeNull();
    expect(rupeesToPaise("abc")).toBeNull();
  });
});

describe("formatINR", () => {
  it("shows paise as whole rupees with the rupee sign and no decimals", () => {
    expect(formatINR(29900)).toBe("₹299");
    expect(formatINR(4900)).toBe("₹49");
    expect(formatINR(0)).toBe("₹0");
  });

  it("groups digits the Indian way (lakhs)", () => {
    expect(formatINR(12345600)).toBe("₹1,23,456");
  });
});

describe("account types people can pick for themselves", () => {
  it("allows customer, restaurant and driver", () => {
    expect([...SIGNUP_ROLES]).toEqual(["customer", "restaurant", "driver"]);
    expect(isSignupRole("driver")).toBe(true);
  });

  it("never allows admin", () => {
    expect(isSignupRole("admin")).toBe(false);
  });
});

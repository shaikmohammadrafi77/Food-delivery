import { describe, expect, it } from "vitest";

import { cuisineMatchPattern, normalizeCuisine, sameCuisine } from "@/lib/cuisine";

describe("cuisine casing", () => {
  it("stores one casing whatever was typed", () => {
    expect(normalizeCuisine("indian")).toBe("Indian");
    expect(normalizeCuisine("INDIAN")).toBe("Indian");
    expect(normalizeCuisine("  south   indian ")).toBe("South Indian");
  });

  it("treats indian and Indian as the same filter", () => {
    expect(sameCuisine("indian", "Indian")).toBe(true);
    expect(sameCuisine("INDIAN ", "Indian")).toBe(true);
    expect(sameCuisine("Indian", "Italian")).toBe(false);
  });

  it("matches the whole cuisine only, never a wildcard", () => {
    expect(cuisineMatchPattern(" indian ")).toBe("indian");
    expect(cuisineMatchPattern("%")).toBe("\\%");
    expect(cuisineMatchPattern("in_ian")).toBe("in\\_ian");
  });
});

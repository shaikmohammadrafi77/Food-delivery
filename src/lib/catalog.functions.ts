import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { fetchRestaurant, fetchRestaurants } from "./catalog.server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const listRestaurants = createServerFn({ method: "GET" })
  .inputValidator((d) =>
    z
      .object({ q: z.string().max(80), cuisine: z.string().max(40), city: z.string().max(80) })
      .parse(d),
  )
  .handler(async ({ data }) => fetchRestaurants(data));

export const getRestaurant = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ id: z.string().max(64) }).parse(d))
  .handler(async ({ data }) => (UUID.test(data.id) ? fetchRestaurant(data.id) : null));

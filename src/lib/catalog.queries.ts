import { queryOptions } from "@tanstack/react-query";

import { getRestaurant, listRestaurants } from "./catalog.functions";

export const restaurantsQuery = (filters: { q: string; cuisine: string; city: string }) =>
  queryOptions({
    queryKey: ["restaurants", filters.q, filters.cuisine, filters.city],
    queryFn: () => listRestaurants({ data: filters }),
    staleTime: 30_000,
  });

export const restaurantQuery = (id: string) =>
  queryOptions({
    queryKey: ["restaurant", id],
    queryFn: () => getRestaurant({ data: { id } }),
    staleTime: 30_000,
  });

export type RestaurantSummary = Awaited<ReturnType<typeof listRestaurants>>["restaurants"][number];

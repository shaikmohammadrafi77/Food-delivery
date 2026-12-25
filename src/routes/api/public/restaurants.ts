import { createFileRoute } from "@tanstack/react-router";

// Same list as /api/restaurants, at the path that stays reachable if the published site ever requires sign-in.
export const Route = createFileRoute("/api/public/restaurants")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { restaurantsApiResponse } = await import("@/lib/catalog.server");
        return restaurantsApiResponse(request);
      },
    },
  },
});

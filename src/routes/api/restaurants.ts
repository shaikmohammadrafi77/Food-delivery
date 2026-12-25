import { createFileRoute } from "@tanstack/react-router";

// GET /api/restaurants?cuisine=Indian&q=dosa — public catalog data only; cuisine matches case-insensitively.
export const Route = createFileRoute("/api/restaurants")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { restaurantsApiResponse } = await import("@/lib/catalog.server");
        return restaurantsApiResponse(request);
      },
    },
  },
});

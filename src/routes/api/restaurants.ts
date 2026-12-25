import { createFileRoute } from "@tanstack/react-router";

// GET /api/restaurants?cuisine=Andhra&city=Kalikiri&q=dosa — public catalog data only; cuisine and city match case-insensitively.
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

import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";

import { Notice, PageShell } from "@/components/order-bits";
import {
  MenuManager,
  RestaurantDetailsForm,
  RestaurantOrders,
} from "@/components/restaurant-dashboard";
import { RoleGate, noindexHead } from "@/components/role-gate";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

const TABS = [
  { id: "orders", label: "Orders" },
  { id: "menu", label: "Menu" },
  { id: "details", label: "Details" },
] as const;
type TabId = (typeof TABS)[number]["id"];

export const Route = createFileRoute("/_authenticated/restaurant")({
  validateSearch: (search: Record<string, unknown>): { tab?: string } => {
    const tab = search["tab"];
    return typeof tab === "string" ? { tab } : {};
  },
  head: () =>
    noindexHead(
      "Restaurant dashboard — Foodebe",
      "Manage your restaurant, menu and incoming orders.",
    ),
  component: () => (
    <RoleGate allow="restaurant">
      <DashboardPage />
    </RoleGate>
  ),
});

function DashboardPage() {
  const { userId } = Route.useRouteContext();
  const search = Route.useSearch();
  const tab: TabId = TABS.find((entry) => entry.id === search.tab)?.id ?? "orders";

  const restaurant = useQuery({
    queryKey: ["my-restaurant", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("restaurants")
        .select("*")
        .eq("owner_id", userId)
        .order("created_at")
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  if (restaurant.isPending) return <PageShell className="max-w-4xl">{null}</PageShell>;
  if (restaurant.isError) {
    return (
      <PageShell className="max-w-4xl">
        <Notice title="We couldn't load your restaurant">
          <Button onClick={() => void restaurant.refetch()}>Try again</Button>
        </Notice>
      </PageShell>
    );
  }

  if (!restaurant.data) {
    return (
      <PageShell className="max-w-2xl">
        <h1 className="text-3xl font-extrabold">Set up your restaurant</h1>
        <p className="mb-6 mt-1 text-muted-foreground">
          Tell customers who you are. You can add your menu next.
        </p>
        <RestaurantDetailsForm userId={userId} restaurant={null} />
      </PageShell>
    );
  }

  const data = restaurant.data;
  return (
    <PageShell className="max-w-4xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-muted-foreground">Restaurant dashboard</p>
          <h1 className="truncate text-3xl font-extrabold">{data.name}</h1>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link to="/restaurants/$restaurantId" params={{ restaurantId: data.id }}>
            View public page
          </Link>
        </Button>
      </div>

      <nav className="mt-6 flex gap-2 border-b" aria-label="Dashboard sections">
        {TABS.map((entry) => (
          <Link
            key={entry.id}
            to="/restaurant"
            search={{ tab: entry.id }}
            aria-current={tab === entry.id ? "page" : undefined}
            className={cn(
              "-mb-px border-b-2 px-4 py-2 text-sm font-semibold transition-colors",
              tab === entry.id
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {entry.label}
          </Link>
        ))}
      </nav>

      <div className="mt-6">
        {tab === "orders" && <RestaurantOrders restaurantId={data.id} />}
        {tab === "menu" && <MenuManager restaurantId={data.id} />}
        {tab === "details" && (
          <RestaurantDetailsForm key={data.updated_at} userId={userId} restaurant={data} />
        )}
      </div>
    </PageShell>
  );
}

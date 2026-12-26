import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";

import { Notice, PageShell, StatusBadge } from "@/components/order-bits";
import { RoleGate, noindexHead } from "@/components/role-gate";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { formatINR } from "@/lib/money";

export const Route = createFileRoute("/_authenticated/orders/")({
  head: () => noindexHead("My orders — Foodebe", "Your Foodebe orders and their status."),
  component: () => (
    <RoleGate allow="customer">
      <OrdersPage />
    </RoleGate>
  ),
});

function OrdersPage() {
  const { userId } = Route.useRouteContext();
  const orders = useQuery({
    queryKey: ["orders", "mine", userId],
    refetchInterval: 15_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("id, status, total_paise, created_at, restaurants(name)")
        .eq("customer_id", userId)
        .order("created_at", { ascending: false })
        .order("id")
        .limit(50);
      if (error) throw error;
      return data;
    },
  });

  return (
    <PageShell className="max-w-3xl">
      <h1 className="text-3xl font-extrabold">My orders</h1>
      <div className="mt-6">
        {orders.isPending ? null : orders.isError ? (
          <Notice title="We couldn't load your orders">
            <Button onClick={() => void orders.refetch()}>Try again</Button>
          </Notice>
        ) : orders.data.length === 0 ? (
          <Notice title="No orders yet">
            <p>Your orders will show up here once you place one.</p>
            <Button asChild>
              <Link to="/">Browse restaurants</Link>
            </Button>
          </Notice>
        ) : (
          <ul className="space-y-3">
            {orders.data.map((order) => (
              <li key={order.id}>
                <Link
                  to="/orders/$orderId"
                  params={{ orderId: order.id }}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-2xl border bg-card p-4 transition-colors hover:bg-accent/40"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold">
                      {order.restaurants?.name ?? "Restaurant"}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {new Date(order.created_at).toLocaleString([], {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}{" "}
                      · {formatINR(order.total_paise)}
                    </p>
                  </div>
                  <StatusBadge status={order.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </PageShell>
  );
}

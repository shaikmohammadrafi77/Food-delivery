import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";

import { Notice, OrderTracker, PageShell, StatusBadge, TotalsRows } from "@/components/order-bits";
import { noindexHead } from "@/components/role-gate";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { formatINR } from "@/lib/money";
import { canCustomerCancel, isActiveStatus } from "@/lib/orders";

export const Route = createFileRoute("/_authenticated/orders/$orderId")({
  head: () =>
    noindexHead(
      "Track your order — Foodebe",
      "Follow your Foodebe order from the kitchen to your door.",
    ),
  component: OrderPage,
});

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function OrderPage() {
  const { orderId } = Route.useParams();
  const { userId } = Route.useRouteContext();
  const queryClient = useQueryClient();

  const order = useQuery({
    queryKey: ["orders", "detail", orderId],
    refetchInterval: (query) =>
      query.state.data && isActiveStatus(query.state.data.status) ? 5_000 : false,
    queryFn: async () => {
      if (!UUID.test(orderId)) return null;
      const { data, error } = await supabase
        .from("orders")
        .select(
          "id, customer_id, status, subtotal_paise, delivery_fee_paise, total_paise, delivery_address, notes, created_at, restaurants(name), order_items(id, name, unit_price_paise, quantity)",
        )
        .eq("id", orderId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const cancel = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("update_order_status", {
        p_order_id: orderId,
        p_status: "cancelled",
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["orders"] });
      toast.success("Order cancelled");
    },
    onError: (error) => toast.error(error.message),
  });

  if (order.isPending) return <PageShell className="max-w-3xl">{null}</PageShell>;
  if (order.isError) {
    return (
      <PageShell className="max-w-3xl">
        <Notice title="We couldn't load this order">
          <Button onClick={() => void order.refetch()}>Try again</Button>
        </Notice>
      </PageShell>
    );
  }
  if (!order.data) {
    return (
      <PageShell className="max-w-3xl">
        <Notice title="Order not found">
          <Button asChild>
            <Link to="/orders">My orders</Link>
          </Button>
        </Notice>
      </PageShell>
    );
  }

  const data = order.data;
  const isCustomer = data.customer_id === userId;

  return (
    <PageShell className="max-w-3xl">
      {isCustomer && (
        <Link
          to="/orders"
          className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> My orders
        </Link>
      )}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold">{data.restaurants?.name ?? "Your order"}</h1>
          <p className="text-sm text-muted-foreground">
            Order #{data.id.slice(0, 8).toUpperCase()} ·{" "}
            {new Date(data.created_at).toLocaleString([], {
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </p>
        </div>
        <StatusBadge status={data.status} />
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <section className="rounded-2xl border bg-card p-5">
          <h2 className="mb-4 text-lg font-bold">Progress</h2>
          <OrderTracker status={data.status} />
          {isCustomer && canCustomerCancel(data.status) && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" className="mt-5 w-full" disabled={cancel.isPending}>
                  Cancel order
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Cancel this order?</AlertDialogTitle>
                  <AlertDialogDescription>
                    You can cancel until the restaurant accepts it. This can't be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Keep order</AlertDialogCancel>
                  <AlertDialogAction onClick={() => cancel.mutate()}>
                    Yes, cancel it
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </section>

        <section className="rounded-2xl border bg-card p-5">
          <h2 className="text-lg font-bold">Summary</h2>
          <ul className="my-4 space-y-2 text-sm">
            {data.order_items.map((item) => (
              <li key={item.id} className="flex justify-between gap-3">
                <span className="min-w-0 truncate">
                  {item.quantity} × {item.name}
                </span>
                <span className="shrink-0">{formatINR(item.unit_price_paise * item.quantity)}</span>
              </li>
            ))}
          </ul>
          <TotalsRows
            subtotal={data.subtotal_paise}
            fee={data.delivery_fee_paise}
            total={data.total_paise}
          />
          <p className="mt-4 text-sm text-muted-foreground">Pay on delivery</p>
          <div className="mt-4 border-t pt-4 text-sm">
            <p className="font-semibold">Delivering to</p>
            <p className="text-muted-foreground">{data.delivery_address}</p>
            {data.notes && <p className="mt-2 text-muted-foreground">Note: {data.notes}</p>}
          </div>
        </section>
      </div>
    </PageShell>
  );
}

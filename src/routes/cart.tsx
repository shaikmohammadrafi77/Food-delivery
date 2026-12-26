import { Link, createFileRoute } from "@tanstack/react-router";

import { Notice, PageShell, QuantityStepper, TotalsRows } from "@/components/order-bits";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/lib/cart";
import { formatINR } from "@/lib/money";

export const Route = createFileRoute("/cart")({
  head: () => ({
    meta: [
      { title: "Your cart — Foodebe" },
      { name: "description", content: "Review the dishes in your Foodebe cart before checkout." },
      { property: "og:title", content: "Your cart — Foodebe" },
      {
        property: "og:description",
        content: "Review the dishes in your Foodebe cart before checkout.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CartPage,
});

function CartPage() {
  const cart = useCart();
  const { user } = useAuth();

  if (!cart.ready) return <PageShell className="max-w-3xl">{null}</PageShell>;

  if (cart.lines.length === 0 || !cart.restaurant) {
    return (
      <PageShell className="max-w-3xl">
        <Notice title="Your cart is empty">
          <p>Pick a restaurant and add a few dishes.</p>
          <Button asChild>
            <Link to="/">Browse restaurants</Link>
          </Button>
        </Notice>
      </PageShell>
    );
  }

  return (
    <PageShell className="max-w-3xl">
      <h1 className="text-3xl font-extrabold">Your cart</h1>
      <p className="mt-1 text-muted-foreground">
        From{" "}
        <Link
          to="/restaurants/$restaurantId"
          params={{ restaurantId: cart.restaurant.id }}
          className="font-semibold text-foreground underline underline-offset-4"
        >
          {cart.restaurant.name}
        </Link>
      </p>

      <ul className="mt-6 divide-y rounded-2xl border bg-card">
        {cart.lines.map((line) => (
          <li
            key={line.menuItemId}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 p-4"
          >
            <div className="min-w-0">
              <p className="truncate font-semibold">{line.name}</p>
              <p className="text-sm text-muted-foreground">{formatINR(line.pricePaise)} each</p>
            </div>
            <div className="flex items-center gap-3">
              <QuantityStepper
                quantity={line.quantity}
                label={line.name}
                onChange={(next) => cart.setQuantity(line.menuItemId, next)}
              />
              <span className="w-16 text-right font-semibold tabular-nums">
                {formatINR(line.pricePaise * line.quantity)}
              </span>
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-6 rounded-2xl border bg-card p-5">
        <TotalsRows
          subtotal={cart.totals.subtotalPaise}
          fee={cart.totals.deliveryFeePaise}
          total={cart.totals.totalPaise}
        />
        <Button asChild size="lg" className="mt-5 w-full rounded-full">
          <Link to="/checkout">{user ? "Go to checkout" : "Sign in to check out"}</Link>
        </Button>
        <Button variant="ghost" className="mt-2 w-full" onClick={cart.clear}>
          Empty cart
        </Button>
      </div>
    </PageShell>
  );
}

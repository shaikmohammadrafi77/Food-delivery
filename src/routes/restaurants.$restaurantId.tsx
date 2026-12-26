import { useSuspenseQuery } from "@tanstack/react-query";
import {
  Link,
  createFileRoute,
  notFound,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { ArrowLeft, Clock, MapPin, Plus } from "lucide-react";
import { toast } from "sonner";

import { Notice, PageShell, QuantityStepper } from "@/components/order-bits";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/lib/cart";
import { restaurantQuery } from "@/lib/catalog.queries";
import { formatINR } from "@/lib/money";

export const Route = createFileRoute("/restaurants/$restaurantId")({
  loader: async ({ context, params }) => {
    const data = await context.queryClient.ensureQueryData(restaurantQuery(params.restaurantId));
    if (!data) throw notFound();
    return { name: data.restaurant.name, description: data.restaurant.description };
  },
  head: ({ loaderData }) => {
    if (!loaderData)
      return { meta: [{ title: "Restaurant — Foodebe" }, { name: "robots", content: "noindex" }] };
    const title = `${loaderData.name} — order on Foodebe`;
    const description = loaderData.description || `Order from ${loaderData.name} on Foodebe.`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: RestaurantPage,
  notFoundComponent: () => (
    <PageShell>
      <Notice title="Restaurant not found">
        <p>It may have closed or the link is wrong.</p>
        <Button asChild>
          <Link to="/">Browse restaurants</Link>
        </Button>
      </Notice>
    </PageShell>
  ),
  errorComponent: RestaurantError,
});

function RestaurantError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <PageShell>
      <Notice title="We couldn't load this restaurant">
        <Button
          onClick={() => {
            void router.invalidate();
            reset();
          }}
        >
          Try again
        </Button>
      </Notice>
    </PageShell>
  );
}

function RestaurantPage() {
  const { restaurantId } = Route.useParams();
  const { data } = useSuspenseQuery(restaurantQuery(restaurantId));
  const cart = useCart();
  const { role } = useAuth();
  if (!data) return null;
  const { restaurant, items } = data;
  const canOrder = role === null || role === "customer";

  const categories = [...new Set(items.map((item) => item.category))];
  const inThisCart = cart.restaurant?.id === restaurant.id;
  const quantityOf = (id: string) =>
    inThisCart ? (cart.lines.find((line) => line.menuItemId === id)?.quantity ?? 0) : 0;

  return (
    <PageShell>
      <Link
        to="/"
        className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> All restaurants
      </Link>

      <div className="mt-4 grid gap-6 md:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          <div className="overflow-hidden rounded-3xl border bg-card shadow-soft">
            <div className="aspect-[3/1] bg-linear-to-br from-primary to-primary-glow">
              {restaurant.image_url && (
                <img
                  src={restaurant.image_url}
                  alt=""
                  fetchPriority="high"
                  className="size-full object-cover"
                />
              )}
            </div>
            <div className="p-5 sm:p-6">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-3xl font-extrabold sm:text-4xl">{restaurant.name}</h1>
                <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-accent-foreground">
                  {restaurant.cuisine}
                </span>
                {!restaurant.is_open && (
                  <span className="rounded-full bg-foreground px-2.5 py-0.5 text-xs font-semibold text-background">
                    Closed right now
                  </span>
                )}
                {!restaurant.is_verified && (
                  <span className="rounded-full border px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
                    Prices unverified
                  </span>
                )}
              </div>
              <p className="mt-2 text-muted-foreground">{restaurant.description}</p>
              {!restaurant.is_verified && (
                <p className="mt-2 text-sm text-muted-foreground">
                  These are standard outlet prices and are not confirmed for this branch.
                </p>
              )}
              <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm font-medium">
                <span className="flex items-center gap-1">
                  <Clock className="size-4 text-primary" /> About {restaurant.prep_minutes} min
                </span>
                {restaurant.address && (
                  <span className="flex items-center gap-1">
                    <MapPin className="size-4 text-primary" /> {restaurant.address}
                  </span>
                )}
                <span className="text-muted-foreground">
                  {restaurant.delivery_fee_paise === 0
                    ? "Free delivery"
                    : `${formatINR(restaurant.delivery_fee_paise)} delivery`}
                </span>
              </p>
            </div>
          </div>

          {items.length === 0 ? (
            <div className="mt-8">
              <Notice title="No menu yet">
                <p>This restaurant hasn't added any dishes.</p>
              </Notice>
            </div>
          ) : (
            categories.map((category) => (
              <section key={category} className="mt-8">
                <h2 className="text-xl font-bold">{category}</h2>
                <ul className="mt-3 divide-y rounded-2xl border bg-card">
                  {items
                    .filter((item) => item.category === category)
                    .map((item) => {
                      const quantity = quantityOf(item.id);
                      const orderable = restaurant.is_open && item.is_available && canOrder;
                      return (
                        <li
                          key={item.id}
                          className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 p-4"
                        >
                          <div className="flex min-w-0 items-center gap-4">
                            {item.image_url && (
                              <img
                                src={item.image_url}
                                alt=""
                                loading="lazy"
                                width={80}
                                height={80}
                                className="size-20 shrink-0 rounded-xl object-cover"
                              />
                            )}
                            <div className="min-w-0">
                              <p className="font-semibold">{item.name}</p>
                              {item.description && (
                                <p className="mt-0.5 text-sm text-muted-foreground">
                                  {item.description}
                                </p>
                              )}
                              <p className="mt-1 text-sm font-semibold text-primary">
                                {formatINR(item.price_paise)}
                                {(item.price_source === "estimate" ||
                                  item.price_source === "review") && (
                                  <span className="ml-2 font-medium text-muted-foreground">
                                    Estimated price
                                  </span>
                                )}
                                {item.price_source === "regional_reference" && (
                                  <span className="ml-2 font-medium text-muted-foreground">
                                    Price from a nearby outlet
                                  </span>
                                )}
                              </p>
                            </div>
                          </div>
                          {!item.is_available ? (
                            <span className="text-sm font-medium text-muted-foreground">
                              Sold out
                            </span>
                          ) : quantity > 0 ? (
                            <QuantityStepper
                              quantity={quantity}
                              label={item.name}
                              onChange={(next) => cart.setQuantity(item.id, next)}
                            />
                          ) : (
                            <Button
                              size="sm"
                              className="rounded-full"
                              disabled={!orderable}
                              aria-label={`Add ${item.name}`}
                              onClick={() => {
                                const replaced = cart.addItem(
                                  {
                                    id: restaurant.id,
                                    name: restaurant.name,
                                    deliveryFeePaise: restaurant.delivery_fee_paise,
                                  },
                                  {
                                    menuItemId: item.id,
                                    name: item.name,
                                    pricePaise: item.price_paise,
                                  },
                                );
                                if (replaced)
                                  toast.info(`Started a new cart for ${restaurant.name}`);
                              }}
                            >
                              <Plus /> Add
                            </Button>
                          )}
                        </li>
                      );
                    })}
                </ul>
              </section>
            ))
          )}
        </div>

        <aside className="md:sticky md:top-24 md:self-start">
          <div className="rounded-2xl border bg-card p-5 shadow-soft">
            <h2 className="text-lg font-bold">Your cart</h2>
            {!canOrder ? (
              <p className="mt-2 text-sm text-muted-foreground">
                Ordering is for customer accounts.
              </p>
            ) : !inThisCart || cart.lines.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">Add dishes to start an order.</p>
            ) : (
              <>
                <ul className="mt-3 space-y-2 text-sm">
                  {cart.lines.map((line) => (
                    <li key={line.menuItemId} className="flex justify-between gap-3">
                      <span className="min-w-0 truncate">
                        {line.quantity} × {line.name}
                      </span>
                      <span className="shrink-0 font-medium">
                        {formatINR(line.pricePaise * line.quantity)}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-4 flex justify-between border-t pt-3 font-semibold">
                  <span>Subtotal</span>
                  <span>{formatINR(cart.totals.subtotalPaise)}</span>
                </div>
                <Button asChild className="mt-4 w-full rounded-full" size="lg">
                  <Link to="/cart">View cart</Link>
                </Button>
              </>
            )}
          </div>
        </aside>
      </div>
    </PageShell>
  );
}

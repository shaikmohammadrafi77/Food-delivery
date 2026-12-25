import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { Clock, Search } from "lucide-react";
import { useState } from "react";
import { z } from "zod";

import heroAsset from "@/assets/hero.jpg.asset.json";
import { PageShell, Notice } from "@/components/order-bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { restaurantsQuery, type RestaurantSummary } from "@/lib/catalog.queries";
import { sameCuisine } from "@/lib/cuisine";
import { formatINR } from "@/lib/money";
import { cn } from "@/lib/utils";

const searchSchema = z.object({
  q: z.string().optional().catch(undefined),
  cuisine: z.string().optional().catch(undefined),
  city: z.string().optional().catch(undefined),
});

export const Route = createFileRoute("/")({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => ({
    q: search.q ?? "",
    cuisine: search.cuisine ?? "",
    city: search.city ?? "",
  }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(restaurantsQuery(deps)),
  head: () => ({
    meta: [
      { title: "Foodebe — food delivery from local restaurants" },
      {
        name: "description",
        content: "Browse local restaurants, fill your cart and track your order with Foodebe.",
      },
      { property: "og:title", content: "Foodebe — food delivery from local restaurants" },
      {
        property: "og:description",
        content: "Browse local restaurants, fill your cart and track your order.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
  errorComponent: IndexError,
  notFoundComponent: () => (
    <PageShell>
      <Notice title="Page not found" />
    </PageShell>
  ),
});

function IndexError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <PageShell>
      <Notice title="We couldn't load restaurants">
        <p>Please try again in a moment.</p>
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

function Index() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const q = search.q ?? "";
  const cuisine = search.cuisine ?? "";
  const city = search.city ?? "";
  const { data } = useSuspenseQuery(restaurantsQuery({ q, cuisine, city }));
  const [term, setTerm] = useState(q);

  return (
    <>
      <section className="border-b bg-secondary/60">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-10 md:grid-cols-[1.1fr_0.9fr] md:py-16">
          <div>
            <p className="inline-flex rounded-full bg-accent px-3 py-1 text-xs font-semibold uppercase tracking-wide text-accent-foreground">
              Local kitchens, delivered
            </p>
            <h1 className="mt-4 text-4xl font-extrabold leading-[1.05] sm:text-6xl">
              Dinner's sorted.
              <span className="block bg-linear-to-r from-primary to-primary-glow bg-clip-text text-transparent">
                Straight to your door.
              </span>
            </h1>
            <p className="mt-4 max-w-md text-base text-muted-foreground sm:text-lg">
              Pick a restaurant, fill your cart and follow your order from the kitchen to your
              table.
            </p>
            <form
              role="search"
              className="mt-6 flex max-w-md gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                const next = term.trim();
                void navigate({ to: ".", search: (prev) => ({ ...prev, q: next || undefined }) });
              }}
            >
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={term}
                  onChange={(event) => setTerm(event.target.value)}
                  placeholder="Search restaurants"
                  aria-label="Search restaurants"
                  maxLength={80}
                  className="h-11 rounded-full bg-card pl-9"
                />
              </div>
              <Button type="submit" size="lg" className="h-11 rounded-full px-6">
                Search
              </Button>
            </form>
          </div>
          <img
            src={heroAsset.url}
            alt="A shared table of pizza, tacos, curry and sushi"
            width={1120}
            height={1400}
            fetchPriority="high"
            className="hidden aspect-[4/5] max-h-[460px] w-full rounded-3xl object-cover shadow-soft md:block"
          />
        </div>
      </section>

      <PageShell>
        <nav aria-label="Filter by city" className="mb-6 flex gap-1 border-b">
          <CityTab label="All" active={city === ""} city={undefined} />
          {data.cities.map((name) => (
            <CityTab key={name} label={name} active={sameCuisine(city, name)} city={name} />
          ))}
        </nav>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-2xl font-bold sm:text-3xl">
            {city
              ? `Restaurants in ${data.cities.find((name) => sameCuisine(city, name)) ?? city}`
              : "Restaurants near you"}
          </h2>
          <div className="flex flex-wrap gap-2" aria-label="Filter by cuisine">
            <CuisineChip label="All" active={cuisine === ""} cuisine={undefined} />
            {data.cuisines.map((name) => (
              <CuisineChip
                key={name}
                label={name}
                active={sameCuisine(cuisine, name)}
                cuisine={name}
              />
            ))}
          </div>
        </div>

        {data.restaurants.length === 0 ? (
          <div className="mt-8">
            <Notice title="No restaurants match">
              <p>Try a different search, city or cuisine.</p>
              <Button asChild variant="outline">
                <Link to="/">Clear filters</Link>
              </Button>
            </Notice>
          </div>
        ) : (
          <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {data.restaurants.map((restaurant, index) => (
              <li key={restaurant.id}>
                <RestaurantCard restaurant={restaurant} eager={index < 3} />
              </li>
            ))}
          </ul>
        )}
      </PageShell>
    </>
  );
}

function CityTab({
  label,
  active,
  city,
}: {
  label: string;
  active: boolean;
  city: string | undefined;
}) {
  return (
    <Link
      to="/"
      search={(prev) => ({ ...prev, city })}
      aria-current={active ? "page" : undefined}
      className={cn(
        "-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors",
        active
          ? "border-primary text-foreground"
          : "border-transparent text-muted-foreground hover:text-foreground",
      )}
    >
      {label}
    </Link>
  );
}

function CuisineChip({
  label,
  active,
  cuisine,
}: {
  label: string;
  active: boolean;
  cuisine: string | undefined;
}) {
  return (
    <Link
      to="/"
      search={(prev) => ({ ...prev, cuisine })}
      className={cn(
        "rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
        active ? "border-foreground bg-foreground text-background" : "bg-card hover:bg-accent",
      )}
    >
      {label}
    </Link>
  );
}

function RestaurantCard({ restaurant, eager }: { restaurant: RestaurantSummary; eager: boolean }) {
  return (
    <Link
      to="/restaurants/$restaurantId"
      params={{ restaurantId: restaurant.id }}
      className="group block overflow-hidden rounded-2xl border bg-card shadow-soft transition-transform hover:-translate-y-1"
    >
      <div className="relative aspect-[3/2] overflow-hidden bg-linear-to-br from-primary to-primary-glow">
        {restaurant.image_url ? (
          <img
            src={restaurant.image_url}
            alt=""
            loading={eager ? "eager" : "lazy"}
            className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <span className="flex size-full items-center justify-center font-display text-6xl font-extrabold text-primary-foreground">
            {restaurant.name.charAt(0)}
          </span>
        )}
        {!restaurant.is_open && (
          <span className="absolute left-3 top-3 rounded-full bg-foreground px-2.5 py-1 text-xs font-semibold text-background">
            Closed
          </span>
        )}
        {!restaurant.is_verified && (
          <span className="absolute right-3 top-3 rounded-full bg-background/90 px-2.5 py-1 text-xs font-semibold text-foreground">
            Prices unverified
          </span>
        )}
      </div>
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <h3 className="min-w-0 truncate text-lg font-bold">{restaurant.name}</h3>
          <span className="shrink-0 rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-accent-foreground">
            {restaurant.cuisine}
          </span>
        </div>
        <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{restaurant.description}</p>
        <p className="mt-3 flex items-center gap-3 text-sm font-medium">
          <span className="flex items-center gap-1">
            <Clock className="size-4 text-primary" /> {restaurant.prep_minutes} min
          </span>
          <span className="text-muted-foreground">
            {restaurant.delivery_fee_paise === 0
              ? "Free delivery"
              : `${formatINR(restaurant.delivery_fee_paise)} delivery`}
          </span>
        </p>
      </div>
    </Link>
  );
}

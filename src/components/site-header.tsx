import { ManageAccountButton, SignOutButton } from "@lovable.dev/lovable-auth-js";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useRouter } from "@tanstack/react-router";
import { LogOut, Settings, ShoppingBag, User as UserIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/hooks/use-auth";
import { lovable } from "@/integrations/lovable-client";
import { useCart } from "@/lib/cart";

const ROLE_NAMES = {
  customer: "Customer",
  restaurant: "Restaurant",
  driver: "Driver",
  admin: "Admin",
} as const;

export function BrandMark() {
  return (
    <span className="flex items-center gap-2">
      <img src="/favicon.svg" alt="" className="size-8" />
      <span className="font-display text-xl font-bold tracking-tight">Foodaby</span>
    </span>
  );
}

export function SiteHeader() {
  const { user, role, loading } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { totals } = useCart();
  const showCart = role === null || role === "customer";

  return (
    <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
        <Link to="/" aria-label="Foodaby home" className="shrink-0">
          <BrandMark />
        </Link>
        <nav className="flex items-center gap-1 sm:gap-2">
          {role === "customer" && (
            <Button asChild variant="ghost" size="sm">
              <Link to="/orders">My orders</Link>
            </Button>
          )}
          {role === "restaurant" && (
            <Button asChild variant="ghost" size="sm">
              <Link to="/restaurant">Dashboard</Link>
            </Button>
          )}
          {role === "driver" && (
            <Button asChild variant="ghost" size="sm">
              <Link to="/driver">Deliveries</Link>
            </Button>
          )}
          {user && !loading && role === null && (
            <Button asChild variant="ghost" size="sm">
              <Link to="/onboarding">Finish setup</Link>
            </Button>
          )}
          {showCart && (
            <Button asChild variant="outline" size="sm" className="relative">
              <Link to="/cart" aria-label={`Cart, ${totals.itemCount} items`}>
                <ShoppingBag />
                <span className="hidden sm:inline">Cart</span>
                {totals.itemCount > 0 && (
                  <span
                    data-testid="cart-count"
                    className="ml-1 rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground"
                  >
                    {totals.itemCount}
                  </span>
                )}
              </Link>
            </Button>
          )}
          {loading ? null : user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="secondary"
                  size="icon"
                  aria-label="Account menu"
                  className="overflow-hidden"
                >
                  {user.image ? (
                    <img src={user.image} alt="" className="size-full object-cover" />
                  ) : (
                    <UserIcon />
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="space-y-0.5">
                  <p className="truncate text-sm font-medium">
                    {user.name ?? user.email ?? "Your account"}
                  </p>
                  {user.name && user.email && (
                    <p className="truncate text-xs font-normal text-muted-foreground">
                      {user.email}
                    </p>
                  )}
                  {role && (
                    <p className="text-xs font-normal text-muted-foreground">
                      {ROLE_NAMES[role]} account
                    </p>
                  )}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <ManageAccountButton client={lovable.auth} locale="en">
                  <Button type="button" variant="ghost" size="sm" className="w-full justify-start">
                    <Settings /> Manage account
                  </Button>
                </ManageAccountButton>
                <SignOutButton
                  client={lovable.auth}
                  callbackURL="/"
                  onSignedOut={() => {
                    queryClient.clear();
                    void router.invalidate();
                  }}
                >
                  <Button type="button" variant="ghost" size="sm" className="w-full justify-start">
                    <LogOut /> Sign out
                  </Button>
                </SignOutButton>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button asChild size="sm">
              <Link to="/auth">Sign in</Link>
            </Button>
          )}
        </nav>
      </div>
    </header>
  );
}

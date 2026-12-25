import { SignInButton, SignUpButton } from "@lovable.dev/lovable-auth-js";
import { Navigate, createFileRoute, useRouter } from "@tanstack/react-router";
import { Bike, Store, UtensilsCrossed } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { lovable } from "@/integrations/lovable-client";

export const Route = createFileRoute("/auth")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { error?: string; error_description?: string } => {
    const error = search["error"];
    const description = search["error_description"];
    return {
      ...(typeof error === "string" && error ? { error } : {}),
      ...(typeof description === "string" && description ? { error_description: description } : {}),
    };
  },
  head: () => ({
    meta: [
      { title: "Sign in or create an account — Foodaby" },
      { name: "description", content: "Sign in to Foodaby as a customer, restaurant or driver." },
      { property: "og:title", content: "Sign in or create an account — Foodaby" },
      {
        property: "og:description",
        content: "Sign in to Foodaby as a customer, restaurant or driver.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

const ROLE_HINTS = [
  { label: "Customer", hint: "Order food", icon: UtensilsCrossed },
  { label: "Restaurant", hint: "Sell food", icon: Store },
  { label: "Driver", hint: "Deliver food", icon: Bike },
] as const;

function AuthPage() {
  const { user, loading } = useAuth();
  const search = Route.useSearch();
  const router = useRouter();
  const [buttonError, setButtonError] = useState<string | null>(null);

  // Already signed in: the next page picks the account type or sends the account to its home.
  if (!loading && user) return <Navigate to="/onboarding" replace />;

  const failed = search.error !== undefined;
  const message =
    search.error === "access_denied"
      ? "Access to Foodaby is limited for this account."
      : (search.error_description ?? null);
  const shared = {
    client: lovable.auth,
    callbackURL: "/onboarding",
    errorCallbackURL: "/auth",
    locale: "en",
    onSignedIn: () => {
      void router.invalidate();
    },
    onError: (error: unknown) => {
      setButtonError(
        error instanceof Error ? error.message : "Sign-in didn't start. Please try again.",
      );
    },
  } as const;

  return (
    <main className="mx-auto w-full max-w-md px-4 py-10 sm:py-16">
      <h1 className="text-3xl font-extrabold">Welcome to Foodaby</h1>
      <p className="mt-1 text-muted-foreground">
        Sign in, or create an account for how you'll use it.
      </p>
      <div className="mt-6 rounded-3xl border bg-card p-6 shadow-soft">
        {failed && (
          <div
            role="alert"
            className="mb-5 rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive"
          >
            <p className="font-semibold">Sign-in didn't complete.</p>
            {message && <p className="mt-1">{message}</p>}
            <p className="mt-1">Please try again.</p>
          </div>
        )}
        <div className="space-y-3">
          <SignInButton {...shared}>
            <Button type="button" size="lg" className="w-full rounded-full">
              Sign in
            </Button>
          </SignInButton>
          <SignUpButton {...shared}>
            <Button type="button" size="lg" variant="outline" className="w-full rounded-full">
              Create account
            </Button>
          </SignUpButton>
          {buttonError && (
            <p role="alert" className="text-sm text-destructive">
              {buttonError}
            </p>
          )}
        </div>
        <p className="mt-6 text-sm font-medium">
          After signing in you'll choose how you use Foodaby:
        </p>
        <ul className="mt-2 grid grid-cols-3 gap-2">
          {ROLE_HINTS.map((option) => (
            <li
              key={option.label}
              className="flex flex-col items-center gap-1 rounded-xl border p-3 text-center"
            >
              <option.icon className="size-5 text-primary" />
              <span className="text-sm font-semibold">{option.label}</span>
              <span className="text-xs text-muted-foreground">{option.hint}</span>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}

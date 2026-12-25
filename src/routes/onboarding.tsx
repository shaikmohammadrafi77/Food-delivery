import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Navigate, createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { Bike, Store, UtensilsCrossed } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { PageShell } from "@/components/order-bits";
import { noindexHead } from "@/components/role-gate";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { roleQueryKey, useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { SIGNUP_ROLES, homeForRole, type SignupRole } from "@/lib/orders";
import { cn } from "@/lib/utils";

// Outside the signed-in layout so an account without a role can still reach it.
export const Route = createFileRoute("/onboarding")({
  beforeLoad: ({ context }) => {
    if (!context.session) throw redirect({ to: "/auth" });
  },
  head: () =>
    noindexHead(
      "Choose your account type — Foodebe",
      "Tell Foodebe whether you order, sell or deliver food.",
    ),
  component: OnboardingPage,
});

const ROLE_OPTIONS: Record<SignupRole, { label: string; hint: string; icon: typeof Bike }> = {
  customer: { label: "Customer", hint: "Order food", icon: UtensilsCrossed },
  restaurant: { label: "Restaurant", hint: "Sell food", icon: Store },
  driver: { label: "Driver", hint: "Deliver food", icon: Bike },
};

function OnboardingPage() {
  const { user, role, loading } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [choice, setChoice] = useState<SignupRole>("customer");
  const [fullName, setFullName] = useState<string | null>(null);
  const name = fullName ?? user?.name ?? "";

  const save = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("choose_role", {
        p_role: choice,
        p_full_name: name.trim(),
      });
      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: async (saved) => {
      if (user) queryClient.setQueryData(roleQueryKey(user.id), saved);
      await navigate({ to: homeForRole(saved), replace: true });
    },
    onError: (error) => toast.error(error.message),
  });

  if (loading) return <PageShell className="max-w-md">{null}</PageShell>;
  if (!user) return <Navigate to="/auth" replace />;
  if (role) return <Navigate to={homeForRole(role)} replace />;

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      toast.error("Enter your name");
      return;
    }
    save.mutate();
  }

  return (
    <main className="mx-auto w-full max-w-md px-4 py-10 sm:py-16">
      <h1 className="text-3xl font-extrabold">How will you use Foodebe?</h1>
      <p className="mt-1 text-muted-foreground">
        Pick one. This can't be changed later for this account.
      </p>
      <form
        onSubmit={onSubmit}
        className="mt-6 space-y-4 rounded-3xl border bg-card p-6 shadow-soft"
      >
        <fieldset>
          <legend className="text-sm font-medium">I am a…</legend>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {SIGNUP_ROLES.map((value) => {
              const option = ROLE_OPTIONS[value];
              return (
                <label
                  key={value}
                  className={cn(
                    "flex cursor-pointer flex-col items-center gap-1 rounded-xl border p-3 text-center transition-colors has-focus-visible:ring-2 has-focus-visible:ring-ring",
                    choice === value ? "border-primary bg-primary/10" : "hover:bg-accent",
                  )}
                >
                  <input
                    type="radio"
                    name="role"
                    value={value}
                    checked={choice === value}
                    onChange={() => setChoice(value)}
                    className="sr-only"
                  />
                  <option.icon className="size-5 text-primary" />
                  <span className="text-sm font-semibold">{option.label}</span>
                  <span className="text-xs text-muted-foreground">{option.hint}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
        <div className="space-y-1.5">
          <Label htmlFor="onboarding-name">
            {choice === "restaurant" ? "Your name" : "Full name"}
          </Label>
          <Input
            id="onboarding-name"
            autoComplete="name"
            required
            maxLength={120}
            value={name}
            onChange={(e) => setFullName(e.target.value)}
          />
        </div>
        <Button type="submit" className="w-full rounded-full" size="lg" disabled={save.isPending}>
          Continue as {ROLE_OPTIONS[choice].label.toLowerCase()}
        </Button>
      </form>
    </main>
  );
}

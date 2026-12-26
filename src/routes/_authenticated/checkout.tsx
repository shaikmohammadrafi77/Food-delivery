import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { Notice, PageShell, TotalsRows } from "@/components/order-bits";
import { RoleGate, noindexHead } from "@/components/role-gate";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useCart } from "@/lib/cart";
import { formatINR } from "@/lib/money";

export const Route = createFileRoute("/_authenticated/checkout")({
  head: () =>
    noindexHead("Checkout — Foodebe", "Enter your delivery details and place your Foodebe order."),
  component: () => (
    <RoleGate allow="customer">
      <CheckoutPage />
    </RoleGate>
  ),
});

const checkoutSchema = z.object({
  name: z.string().trim().min(1, "Enter your name").max(120),
  phone: z.string().trim().min(5, "Enter a valid phone number").max(30),
  address: z.string().trim().min(5, "Enter a delivery address").max(300),
  notes: z.string().trim().max(500, "Keep notes under 500 characters"),
});

function CheckoutPage() {
  const { userId } = Route.useRouteContext();
  const cart = useCart();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ name: "", phone: "", address: "", notes: "" });
  const [prefilled, setPrefilled] = useState(false);

  const profile = useQuery({
    queryKey: ["profile", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("full_name, phone")
        .eq("id", userId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    const saved = profile.data;
    if (prefilled || !saved) return;
    setPrefilled(true);
    setForm((prev) => ({
      ...prev,
      name: prev.name || saved.full_name,
      phone: prev.phone || saved.phone,
    }));
  }, [profile.data, prefilled]);

  const placeOrder = useMutation({
    mutationFn: async (input: z.infer<typeof checkoutSchema>) => {
      if (!cart.restaurant) throw new Error("Your cart is empty");
      const { data, error } = await supabase.rpc("place_order", {
        p_restaurant_id: cart.restaurant.id,
        p_items: cart.lines.map((line) => ({
          menu_item_id: line.menuItemId,
          quantity: line.quantity,
        })),
        p_customer_name: input.name,
        p_customer_phone: input.phone,
        p_delivery_address: input.address,
        p_notes: input.notes,
      });
      if (error) throw new Error(error.message);
      // Remember the phone for next time; a failure here must not block the order.
      await supabase.from("profiles").update({ phone: input.phone }).eq("id", userId);
      return data;
    },
    onSuccess: async (orderId) => {
      await queryClient.invalidateQueries({ queryKey: ["orders"] });
      await queryClient.invalidateQueries({ queryKey: ["profile"] });
      await navigate({ to: "/orders/$orderId", params: { orderId } });
      cart.clear();
      toast.success("Order placed");
    },
    onError: (error) => toast.error(error.message),
  });

  if (!cart.ready) return <PageShell className="max-w-4xl">{null}</PageShell>;
  if (!cart.restaurant || cart.lines.length === 0) {
    return (
      <PageShell className="max-w-4xl">
        <Notice title="Nothing to check out">
          <p>Your cart is empty.</p>
          <Button asChild>
            <Link to="/">Browse restaurants</Link>
          </Button>
        </Notice>
      </PageShell>
    );
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = checkoutSchema.safeParse(form);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Check the form and try again");
      return;
    }
    placeOrder.mutate(parsed.data);
  }

  const field = (key: keyof typeof form) => ({
    value: form[key],
    onChange: (event: { target: { value: string } }) =>
      setForm((prev) => ({ ...prev, [key]: event.target.value })),
  });

  return (
    <PageShell className="max-w-4xl">
      <h1 className="text-3xl font-extrabold">Checkout</h1>
      <form onSubmit={onSubmit} className="mt-6 grid gap-6 md:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4 rounded-2xl border bg-card p-5">
          <h2 className="text-lg font-bold">Delivery details</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="checkout-name">Name</Label>
              <Input
                id="checkout-name"
                autoComplete="name"
                required
                maxLength={120}
                {...field("name")}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="checkout-phone">Phone</Label>
              <Input
                id="checkout-phone"
                type="tel"
                autoComplete="tel"
                required
                maxLength={30}
                {...field("phone")}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="checkout-address">Delivery address</Label>
            <Input
              id="checkout-address"
              autoComplete="street-address"
              required
              maxLength={300}
              {...field("address")}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="checkout-notes">Notes for the restaurant (optional)</Label>
            <Textarea id="checkout-notes" maxLength={500} rows={3} {...field("notes")} />
          </div>
          <div className="rounded-xl bg-accent px-4 py-3 text-sm text-accent-foreground">
            <p className="font-semibold">Pay on delivery</p>
            <p>Card payments arrive in the next phase. For now you pay when your food arrives.</p>
          </div>
        </div>

        <div className="h-fit rounded-2xl border bg-card p-5 shadow-soft">
          <h2 className="text-lg font-bold">{cart.restaurant.name}</h2>
          <ul className="my-4 space-y-2 text-sm">
            {cart.lines.map((line) => (
              <li key={line.menuItemId} className="flex justify-between gap-3">
                <span className="min-w-0 truncate">
                  {line.quantity} × {line.name}
                </span>
                <span className="shrink-0">{formatINR(line.pricePaise * line.quantity)}</span>
              </li>
            ))}
          </ul>
          <TotalsRows
            subtotal={cart.totals.subtotalPaise}
            fee={cart.totals.deliveryFeePaise}
            total={cart.totals.totalPaise}
          />
          <Button
            type="submit"
            size="lg"
            className="mt-5 w-full rounded-full"
            disabled={placeOrder.isPending}
          >
            {placeOrder.isPending ? "Placing order…" : "Place order"}
          </Button>
        </div>
      </form>
    </PageShell>
  );
}

import { createFileRoute } from "@tanstack/react-router";
import { Bike } from "lucide-react";

import { PageShell } from "@/components/order-bits";
import { RoleGate, noindexHead } from "@/components/role-gate";

export const Route = createFileRoute("/_authenticated/driver")({
  head: () => noindexHead("Deliveries — Foodebe", "Your Foodebe driver home."),
  component: () => (
    <RoleGate allow="driver">
      <PageShell className="max-w-2xl">
        <div className="rounded-3xl border bg-card p-8 text-center shadow-soft">
          <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-accent text-accent-foreground">
            <Bike className="size-7" />
          </span>
          <h1 className="mt-4 text-3xl font-extrabold">Your driver account is ready</h1>
          <p className="mx-auto mt-2 max-w-md text-muted-foreground">
            Delivery assignments open in the next phase. Orders that are ready for pickup will appear here for you to
            accept and deliver.
          </p>
        </div>
      </PageShell>
    </RoleGate>
  ),
});

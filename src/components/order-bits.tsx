import { Check, Minus, Plus } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MAX_QUANTITY, STATUS_LABELS, TRACK_STEPS, type OrderStatus } from "@/lib/orders";
import { formatINR } from "@/lib/money";
import { cn } from "@/lib/utils";

export function StatusBadge({ status }: { status: OrderStatus }) {
  return (
    <Badge
      data-testid="order-status"
      className={cn(
        "border-transparent",
        status === "delivered" && "bg-success text-success-foreground",
        status === "cancelled" && "bg-destructive text-destructive-foreground",
        status === "pending" && "bg-accent text-accent-foreground",
        status !== "delivered" &&
          status !== "cancelled" &&
          status !== "pending" &&
          "bg-primary text-primary-foreground",
      )}
    >
      {STATUS_LABELS[status]}
    </Badge>
  );
}

export function OrderTracker({ status }: { status: OrderStatus }) {
  if (status === "cancelled") {
    return (
      <p className="rounded-xl bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive">
        This order was cancelled.
      </p>
    );
  }
  const current = TRACK_STEPS.indexOf(status);
  return (
    <ol className="space-y-0">
      {TRACK_STEPS.map((step, index) => {
        const done = index < current || status === "delivered";
        const active = index === current && status !== "delivered";
        return (
          <li key={step} className="flex gap-3" aria-current={active ? "step" : undefined}>
            <div className="flex flex-col items-center">
              <span
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-semibold",
                  done && "border-success bg-success text-success-foreground",
                  active && "border-primary bg-primary text-primary-foreground",
                  !done && !active && "border-border bg-background text-muted-foreground",
                )}
              >
                {done ? <Check className="size-4" /> : index + 1}
              </span>
              {index < TRACK_STEPS.length - 1 && (
                <span className={cn("my-1 h-6 w-0.5", done ? "bg-success" : "bg-border")} />
              )}
            </div>
            <p
              className={cn(
                "pt-1 text-sm",
                active ? "font-semibold" : done ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {STATUS_LABELS[step]}
            </p>
          </li>
        );
      })}
    </ol>
  );
}

export function QuantityStepper({
  quantity,
  onChange,
  label,
}: {
  quantity: number;
  onChange: (next: number) => void;
  label: string;
}) {
  return (
    <div className="flex shrink-0 items-center gap-1 rounded-full border bg-card p-0.5">
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className="rounded-full"
        aria-label={`Remove one ${label}`}
        onClick={() => onChange(quantity - 1)}
      >
        <Minus />
      </Button>
      <span
        className="w-6 text-center text-sm font-semibold tabular-nums"
        aria-label={`${label} quantity`}
      >
        {quantity}
      </span>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className="rounded-full"
        aria-label={`Add one ${label}`}
        disabled={quantity >= MAX_QUANTITY}
        onClick={() => onChange(quantity + 1)}
      >
        <Plus />
      </Button>
    </div>
  );
}

export function PageShell({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <main className={cn("mx-auto w-full max-w-6xl px-4 py-8 sm:py-10", className)}>{children}</main>
  );
}

export function Notice({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed bg-card px-6 py-12 text-center">
      <h2 className="text-xl font-semibold">{title}</h2>
      {children && (
        <div className="mx-auto mt-2 max-w-md space-y-4 text-sm text-muted-foreground">
          {children}
        </div>
      )}
    </div>
  );
}

export function TotalsRows({
  subtotal,
  fee,
  total,
}: {
  subtotal: number;
  fee: number;
  total: number;
}) {
  return (
    <dl className="space-y-2 text-sm">
      <div className="flex justify-between">
        <dt className="text-muted-foreground">Subtotal</dt>
        <dd data-testid="subtotal">{formatINR(subtotal)}</dd>
      </div>
      <div className="flex justify-between">
        <dt className="text-muted-foreground">Delivery</dt>
        <dd>{formatINR(fee)}</dd>
      </div>
      <div className="flex justify-between border-t pt-2 text-base font-bold">
        <dt>Total</dt>
        <dd data-testid="total">{formatINR(total)}</dd>
      </div>
    </dl>
  );
}

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { Notice, StatusBadge } from "@/components/order-bits";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { normalizeCuisine } from "@/lib/cuisine";
import { rupeesToPaise, formatINR } from "@/lib/money";
import {
  RESTAURANT_ACTION_LABELS,
  isActiveStatus,
  nextRestaurantStatuses,
  type OrderStatus,
} from "@/lib/orders";

export type Restaurant = Tables<"restaurants">;
type MenuItem = Tables<"menu_items">;

/* ---------- Restaurant details (create + edit) ---------- */

const detailsSchema = z.object({
  name: z.string().trim().min(1, "Enter a restaurant name").max(120),
  cuisine: z.string().trim().min(1, "Enter a cuisine").max(40),
  description: z.string().trim().max(600),
  address: z.string().trim().max(200),
  prepMinutes: z.coerce
    .number()
    .int()
    .min(5, "Prep time must be 5–180 minutes")
    .max(180, "Prep time must be 5–180 minutes"),
});

export function RestaurantDetailsForm({
  userId,
  restaurant,
}: {
  userId: string;
  restaurant: Restaurant | null;
}) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    name: restaurant?.name ?? "",
    cuisine: restaurant?.cuisine ?? "",
    description: restaurant?.description ?? "",
    address: restaurant?.address ?? "",
    fee: restaurant ? (restaurant.delivery_fee_paise / 100).toFixed(2) : "49",
    prepMinutes: String(restaurant?.prep_minutes ?? 30),
  });

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ["my-restaurant"] });
    await queryClient.invalidateQueries({ queryKey: ["restaurants"] });
    await queryClient.invalidateQueries({ queryKey: ["restaurant"] });
  };

  const save = useMutation({
    mutationFn: async () => {
      const parsed = detailsSchema.safeParse(form);
      if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Check the form");
      const feePaise =
        form.fee.trim() === "0" || form.fee.trim() === "0.00" ? 0 : rupeesToPaise(form.fee);
      if (feePaise === null || feePaise > 50000)
        throw new Error("Delivery fee must be between ₹0 and ₹500");
      const values = {
        name: parsed.data.name,
        cuisine: normalizeCuisine(parsed.data.cuisine),
        description: parsed.data.description,
        address: parsed.data.address,
        delivery_fee_paise: feePaise,
        prep_minutes: parsed.data.prepMinutes,
      };
      const { error } = restaurant
        ? await supabase.from("restaurants").update(values).eq("id", restaurant.id)
        : await supabase.from("restaurants").insert({ ...values, owner_id: userId });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await invalidate();
      toast.success(restaurant ? "Details saved" : "Restaurant created");
    },
    onError: (error) => toast.error(error.message),
  });

  const toggleOpen = useMutation({
    mutationFn: async (isOpen: boolean) => {
      if (!restaurant) return;
      const { error } = await supabase
        .from("restaurants")
        .update({ is_open: isOpen })
        .eq("id", restaurant.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: invalidate,
    onError: (error) => toast.error(error.message),
  });

  const remove = useMutation({
    mutationFn: async () => {
      if (!restaurant) return;
      const { error } = await supabase.from("restaurants").delete().eq("id", restaurant.id);
      if (error) {
        throw new Error(
          error.code === "23503"
            ? "This restaurant has orders, so it can't be deleted. Close it instead."
            : error.message,
        );
      }
    },
    onSuccess: async () => {
      await invalidate();
      toast.success("Restaurant deleted");
    },
    onError: (error) => toast.error(error.message),
  });

  const field = (key: keyof typeof form) => ({
    value: form[key],
    onChange: (event: { target: { value: string } }) =>
      setForm((prev) => ({ ...prev, [key]: event.target.value })),
  });

  return (
    <div className="space-y-6">
      {restaurant && (
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-2xl border bg-card p-5">
          <div className="min-w-0">
            <Label htmlFor="restaurant-open" className="text-base font-semibold">
              Accepting orders
            </Label>
            <p className="text-sm text-muted-foreground">
              Turn off to show as closed and stop new orders.
            </p>
          </div>
          <Switch
            id="restaurant-open"
            checked={restaurant.is_open}
            disabled={toggleOpen.isPending}
            onCheckedChange={(checked) => toggleOpen.mutate(checked)}
          />
        </div>
      )}

      <form
        className="space-y-4 rounded-2xl border bg-card p-5"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          save.mutate();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="restaurant-name">Restaurant name</Label>
            <Input id="restaurant-name" required maxLength={120} {...field("name")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="restaurant-cuisine">Cuisine</Label>
            <Input
              id="restaurant-cuisine"
              required
              maxLength={40}
              placeholder="Pizza, Thai, Burgers…"
              {...field("cuisine")}
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="restaurant-description">Short description</Label>
          <Textarea
            id="restaurant-description"
            rows={3}
            maxLength={600}
            {...field("description")}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="restaurant-address">Address</Label>
          <Input id="restaurant-address" maxLength={200} {...field("address")} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="restaurant-fee">Delivery fee (₹)</Label>
            <Input id="restaurant-fee" inputMode="decimal" required {...field("fee")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="restaurant-prep">Typical prep time (minutes)</Label>
            <Input id="restaurant-prep" inputMode="numeric" required {...field("prepMinutes")} />
          </div>
        </div>
        <Button type="submit" className="rounded-full" disabled={save.isPending}>
          {restaurant ? "Save details" : "Create restaurant"}
        </Button>
      </form>

      {restaurant && (
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline" className="text-destructive" disabled={remove.isPending}>
              <Trash2 /> Delete restaurant
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete {restaurant.name}?</AlertDialogTitle>
              <AlertDialogDescription>
                This removes the restaurant and its whole menu. It can't be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep it</AlertDialogCancel>
              <AlertDialogAction onClick={() => remove.mutate()}>Delete</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
}

/* ---------- Menu ---------- */

const itemSchema = z.object({
  name: z.string().trim().min(1, "Enter a dish name").max(120),
  category: z.string().trim().min(1, "Enter a category").max(40),
  description: z.string().trim().max(400),
});

export function MenuManager({ restaurantId }: { restaurantId: string }) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<MenuItem | "new" | null>(null);

  const items = useQuery({
    queryKey: ["my-menu", restaurantId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("menu_items")
        .select("*")
        .eq("restaurant_id", restaurantId)
        .order("category")
        .order("name")
        .order("id")
        .limit(500);
      if (error) throw error;
      return data;
    },
  });

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ["my-menu", restaurantId] });
    await queryClient.invalidateQueries({ queryKey: ["restaurant", restaurantId] });
  };

  const setAvailable = useMutation({
    mutationFn: async (input: { id: string; available: boolean }) => {
      const { error } = await supabase
        .from("menu_items")
        .update({ is_available: input.available })
        .eq("id", input.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: invalidate,
    onError: (error) => toast.error(error.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("menu_items").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await invalidate();
      toast.success("Dish removed");
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold">Menu</h2>
        <Button className="rounded-full" onClick={() => setEditing("new")}>
          <Plus /> Add dish
        </Button>
      </div>

      <div className="mt-4">
        {items.isPending ? null : items.isError ? (
          <Notice title="We couldn't load your menu">
            <Button onClick={() => void items.refetch()}>Try again</Button>
          </Notice>
        ) : items.data.length === 0 ? (
          <Notice title="Your menu is empty">
            <p>Add your first dish so customers can order.</p>
          </Notice>
        ) : (
          <ul className="divide-y rounded-2xl border bg-card">
            {items.data.map((item) => (
              <li
                key={item.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 p-4"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold">{item.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {item.category} · {formatINR(item.price_paise)}
                  </p>
                </div>
                <div className="flex items-center gap-1 sm:gap-2">
                  <Switch
                    checked={item.is_available}
                    aria-label={`${item.name} available`}
                    onCheckedChange={(checked) =>
                      setAvailable.mutate({ id: item.id, available: checked })
                    }
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Edit ${item.name}`}
                    onClick={() => setEditing(item)}
                  >
                    <Pencil />
                  </Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="ghost" size="icon" aria-label={`Delete ${item.name}`}>
                        <Trash2 />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete {item.name}?</AlertDialogTitle>
                        <AlertDialogDescription>
                          It will disappear from your menu right away.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Keep it</AlertDialogCancel>
                        <AlertDialogAction onClick={() => remove.mutate(item.id)}>
                          Delete
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {editing !== null && (
        <MenuItemDialog
          key={editing === "new" ? "new" : editing.id}
          restaurantId={restaurantId}
          item={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={invalidate}
        />
      )}
    </div>
  );
}

function MenuItemDialog({
  restaurantId,
  item,
  onClose,
  onSaved,
}: {
  restaurantId: string;
  item: MenuItem | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [form, setForm] = useState({
    name: item?.name ?? "",
    category: item?.category ?? "Mains",
    description: item?.description ?? "",
    price: item ? (item.price_paise / 100).toFixed(2) : "",
  });

  const save = useMutation({
    mutationFn: async () => {
      const parsed = itemSchema.safeParse(form);
      if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Check the form");
      const pricePaise = rupeesToPaise(form.price);
      if (pricePaise === null || pricePaise < 100 || pricePaise > 10000000)
        throw new Error("Enter a price in rupees, like 249");
      const values = { ...parsed.data, price_paise: pricePaise };
      const { error } = item
        ? await supabase.from("menu_items").update(values).eq("id", item.id)
        : await supabase.from("menu_items").insert({ ...values, restaurant_id: restaurantId });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await onSaved();
      toast.success(item ? "Dish saved" : "Dish added");
      onClose();
    },
    onError: (error) => toast.error(error.message),
  });

  const field = (key: keyof typeof form) => ({
    value: form[key],
    onChange: (event: { target: { value: string } }) =>
      setForm((prev) => ({ ...prev, [key]: event.target.value })),
  });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{item ? "Edit dish" : "Add a dish"}</DialogTitle>
          <DialogDescription>Customers see this on your menu.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            save.mutate();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="dish-name">Dish name</Label>
            <Input id="dish-name" required maxLength={120} {...field("name")} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="dish-category">Category</Label>
              <Input id="dish-category" required maxLength={40} {...field("category")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dish-price">Price (₹)</Label>
              <Input
                id="dish-price"
                inputMode="decimal"
                required
                placeholder="249"
                {...field("price")}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="dish-description">Description</Label>
            <Textarea id="dish-description" rows={3} maxLength={400} {...field("description")} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {item ? "Save dish" : "Add dish"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ---------- Orders ---------- */

export function RestaurantOrders({ restaurantId }: { restaurantId: string }) {
  const queryClient = useQueryClient();

  const orders = useQuery({
    queryKey: ["orders", "restaurant", restaurantId],
    refetchInterval: 10_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select(
          "id, status, total_paise, customer_name, customer_phone, delivery_address, notes, created_at, order_items(id, name, quantity)",
        )
        .eq("restaurant_id", restaurantId)
        .order("created_at", { ascending: false })
        .order("id")
        .limit(100);
      if (error) throw error;
      return data;
    },
  });

  const move = useMutation({
    mutationFn: async (input: { id: string; status: OrderStatus }) => {
      const { error } = await supabase.rpc("update_order_status", {
        p_order_id: input.id,
        p_status: input.status,
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
    onError: (error) => toast.error(error.message),
  });

  if (orders.isPending) return null;
  if (orders.isError) {
    return (
      <Notice title="We couldn't load orders">
        <Button onClick={() => void orders.refetch()}>Try again</Button>
      </Notice>
    );
  }

  const active = orders.data.filter((order) => isActiveStatus(order.status));
  const past = orders.data.filter((order) => !isActiveStatus(order.status));

  const renderOrder = (order: (typeof orders.data)[number]) => (
    <li key={order.id} className="rounded-2xl border bg-card p-5" data-testid="restaurant-order">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold">
            #{order.id.slice(0, 8).toUpperCase()} · {order.customer_name}
          </p>
          <p className="text-sm text-muted-foreground">
            {new Date(order.created_at).toLocaleString([], {
              dateStyle: "medium",
              timeStyle: "short",
            })}{" "}
            · {formatINR(order.total_paise)}
          </p>
        </div>
        <StatusBadge status={order.status} />
      </div>
      <ul className="mt-3 space-y-1 text-sm">
        {order.order_items.map((item) => (
          <li key={item.id}>
            {item.quantity} × {item.name}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-muted-foreground">
        {order.delivery_address} · {order.customer_phone}
      </p>
      {order.notes && <p className="mt-1 text-sm text-muted-foreground">Note: {order.notes}</p>}
      {nextRestaurantStatuses(order.status).length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {nextRestaurantStatuses(order.status).map((status) => (
            <Button
              key={status}
              size="sm"
              className="rounded-full"
              variant={status === "cancelled" ? "outline" : "default"}
              disabled={move.isPending}
              onClick={() => move.mutate({ id: order.id, status })}
            >
              {RESTAURANT_ACTION_LABELS[status]}
            </Button>
          ))}
        </div>
      )}
    </li>
  );

  return (
    <div className="space-y-8">
      <section>
        <h2 className="text-xl font-bold">Active orders</h2>
        <div className="mt-4">
          {active.length === 0 ? (
            <Notice title="No active orders">
              <p>New orders appear here automatically.</p>
            </Notice>
          ) : (
            <ul className="space-y-3">{active.map(renderOrder)}</ul>
          )}
        </div>
      </section>
      {past.length > 0 && (
        <section>
          <h2 className="text-xl font-bold">Finished</h2>
          <ul className="mt-4 space-y-3">{past.map(renderOrder)}</ul>
        </section>
      )}
    </div>
  );
}

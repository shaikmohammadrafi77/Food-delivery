const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

/** The one place money is formatted: integer paise in, whole rupees ("₹1,23,456") out. */
export function formatINR(paise: number): string {
  return inr.format(paise / 100);
}

/** Parses a price typed in rupees ("249" or "249.50") into integer paise; null when it is not a valid price. */
export function rupeesToPaise(input: string): number | null {
  const trimmed = input.trim().replace(/,/g, "");
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(trimmed)) return null;
  const [rupees = "0", fraction = ""] = trimmed.split(".");
  const paise = Number(rupees) * 100 + Number(fraction.padEnd(2, "0"));
  return paise >= 1 ? paise : null;
}

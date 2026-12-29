export function dollars(cents: number): string {
  const text = (Math.abs(cents) / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
  });
  return cents < 0 ? `−${text}` : text;
}

/** Leaves off the cents when there are none, for round prices. */
export function wholeDollars(cents: number): string {
  return dollars(cents).replace(".00", "");
}

/** With a plus or minus sign, for gains and losses. */
export function signedDollars(cents: number): string {
  return cents > 0 ? `+${dollars(cents)}` : dollars(cents);
}

export function signedPercent(value: number): string {
  const text = `${Math.abs(value).toFixed(2)}%`;
  if (Number(value.toFixed(2)) === 0) return "0.00%";
  return value > 0 ? `+${text}` : `−${text}`;
}

export function price(value: number, decimals: number): string {
  return value.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function quantity(value: number): string {
  return value.toLocaleString("en-US", { maximumSignificantDigits: 6 });
}

/** Reads what a person typed, such as "1,250.50". Null when it isn't a dollar amount. */
export function parseCents(text: string): number | null {
  const clean = text.replace(/[$,\s]/g, "");
  if (!/^(\d+(\.\d{0,2})?|\.\d{1,2})$/.test(clean)) return null;
  return Math.round(Number(clean) * 100);
}

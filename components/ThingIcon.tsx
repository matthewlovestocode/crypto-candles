import type { ReactNode } from "react";
import type { ThingId } from "@/lib/life";

const ICONS: Record<ThingId, ReactNode> = {
  espresso: <path d="M8 6h24v8H8zM11 14v20M8 34h24M22 14v4M17 22h11v4a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM28 23h3v4h-3" />,
  watch: <path d="M14 11l2-7h8l2 7M14 29l2 7h8l2-7M20 15v5l4 2M30 20a10 10 0 1 1-20 0 10 10 0 0 1 20 0z" />,
  motorbike: <path d="M15 27a6 6 0 1 1-12 0 6 6 0 0 1 12 0zM37 27a6 6 0 1 1-12 0 6 6 0 0 1 12 0zM9 27l6-10h12l4 10M15 17l5 10h5l4-10-3-6h-5M8 15h8" />,
  car: <path d="M3 26v-5l7-3 6-6h10l7 6 4 2v6h-4M11 26h14M3 26h1M12 18h18M20 12v6M11 26a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0zM33 26a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0z" />,
  art: <path d="M5 8h30v24H5zM10 13h20v14H10zM10 25l6-7 5 5 3-3 6 6M20 8l-4-5M20 8l4-5" />,
  yacht: <path d="M3 26h34l-5 8H8zM9 26l4-8h14l5 8M16 18l2-6h8l2 6M22 12V5M16 22h2M22 22h2" />,
};

export default function ThingIcon({ thing }: { thing: ThingId }) {
  return (
    <svg className="thing-icon" viewBox="0 0 40 40" aria-hidden="true">
      {ICONS[thing]}
    </svg>
  );
}

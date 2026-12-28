import type { NextRequest } from "next/server";
import { getCandles } from "@/lib/coinbase";
import { COINS, INTERVALS } from "@/lib/markets";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const coin = COINS.find((c) => c.symbol === params.get("coin"));
  const interval = INTERVALS.find((i) => i.id === params.get("interval"));
  if (!coin || !interval) {
    return Response.json({ error: "Unknown coin or interval" }, { status: 400 });
  }

  try {
    const candles = await getCandles(coin, interval);
    return Response.json({ candles }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Failed to load candles:", error);
    return Response.json({ error: "Price data is unavailable right now" }, { status: 502 });
  }
}

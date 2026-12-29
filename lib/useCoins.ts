import { useCallback, useEffect, useMemo, useState } from "react";
import { getCoins } from "./coinbase";
import type { Coin } from "./markets";

/** Every tradable coin, or null while loading. */
export function useCoins() {
  const [coins, setCoins] = useState<Coin[] | null>(null);
  const [failed, setFailed] = useState(false);
  const retry = useCallback(() => {
    setFailed(false);
    getCoins().then(setCoins, () => setFailed(true));
  }, []);
  useEffect(retry, [retry]);
  const bySymbol = useMemo(() => new Map(coins?.map((c) => [c.symbol, c])), [coins]);
  return { coins, failed, retry, bySymbol };
}

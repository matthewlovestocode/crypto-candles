import { useState, useTransition } from "react";
import type { Result } from "@/app/actions";

/** Runs a server action, keeping track of whether it is busy and what went wrong. */
export function useAction() {
  const [busy, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  function run<T>(action: () => Promise<Result<T>>, onDone?: (value: T) => void) {
    setError(null);
    startTransition(async () => {
      try {
        const result = await action();
        // A successful redirect returns nothing.
        if (!result) return;
        if (result.ok) onDone?.(result.value);
        else setError(result.error);
      } catch (e) {
        // Next.js uses a thrown value to redirect, which must carry on upwards.
        if (e && typeof e === "object" && "digest" in e && String(e.digest).startsWith("NEXT_")) throw e;
        setError("Something went wrong. Try again.");
      }
    });
  }
  return { busy, error, run };
}

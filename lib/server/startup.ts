import { startBackups } from "./backup";
import { closeAllRooms } from "./rooms";

/** Long enough to finish an order. Render forces the server to stop after 30 seconds. */
const STOP_WITHIN_MS = 5_000;

function stop() {
  closeAllRooms();
  // Next.js waits for every connection to finish, but browsers and proxies can keep reusing one.
  setTimeout(() => process.exit(0), STOP_WITHIN_MS).unref();
}

export function startUp() {
  startBackups();
  process.once("SIGTERM", stop);
  process.once("SIGINT", stop);
}

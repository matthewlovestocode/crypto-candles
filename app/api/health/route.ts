import { db } from "@/lib/server/db";

export const dynamic = "force-dynamic";

/** Render calls this to check that the server and its database work. */
export function GET() {
  db().prepare("SELECT 1 FROM players LIMIT 1").get();
  return new Response("ok");
}

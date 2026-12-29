import { getStandings } from "@/lib/server/games";

export async function GET() {
  return Response.json(await getStandings(), { headers: { "Cache-Control": "no-store" } });
}

import { redirect } from "next/navigation";
import GameScreen from "@/components/GameScreen";
import { findGame } from "@/lib/server/games";
import { currentPlayer } from "@/lib/server/players";

export default async function Page({ params }: PageProps<"/play/[id]">) {
  const player = await currentPlayer();
  const game = player && findGame(player.id, (await params).id);
  if (!game) redirect("/");
  return <GameScreen initialGame={game} />;
}

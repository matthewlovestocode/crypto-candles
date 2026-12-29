import { redirect } from "next/navigation";
import GameScreen from "@/components/GameScreen";
import { listMuted } from "@/lib/server/chat";
import { findGame } from "@/lib/server/games";
import { currentPlayer, isModerator } from "@/lib/server/players";

export default async function Page({ params }: PageProps<"/play/[id]">) {
  const player = await currentPlayer();
  const { id } = await params;
  const game = player && findGame(player.id, id);
  // Someone else's game, or one opened while signed out, can still be watched.
  if (!game) redirect(`/watch/${encodeURIComponent(id)}`);
  return (
    <GameScreen
      initialGame={game}
      nickname={player.nickname}
      muted={listMuted(player)}
      isModerator={isModerator(player.nickname)}
    />
  );
}

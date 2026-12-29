import Start from "@/components/Start";
import { listGames } from "@/lib/server/games";
import { listBlocked } from "@/lib/server/moderation";
import { currentPlayer, isModerator } from "@/lib/server/players";

export default async function Page() {
  const player = await currentPlayer();
  return (
    <Start
      nickname={player?.nickname ?? null}
      games={player ? listGames(player.id) : []}
      blocked={player && isModerator(player.nickname) ? listBlocked(player) : undefined}
    />
  );
}

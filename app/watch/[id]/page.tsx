import type { Metadata } from "next";
import { notFound } from "next/navigation";
import WatchScreen from "@/components/WatchScreen";
import { findPublicGame } from "@/lib/server/games";
import { currentPlayer } from "@/lib/server/players";
import { roomState } from "@/lib/server/rooms";

type Props = PageProps<"/watch/[id]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = findPublicGame((await params).id);
  return { title: found ? `${found.nickname} in Mr. Anderson` : "Mr. Anderson" };
}

export default async function Page({ params }: Props) {
  const { id } = await params;
  const found = findPublicGame(id);
  if (!found) notFound();
  return (
    <WatchScreen
      // A different game starts over, rather than keeping the last one's state.
      key={id}
      you={(await currentPlayer())?.nickname ?? null}
      initial={{ game: found.game, nickname: found.nickname, ...roomState(id) }}
    />
  );
}

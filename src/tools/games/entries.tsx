import type { ToolEntry } from "@/tools/types";
import { GamePlayer } from "./GamePlayer";
import { GAMES, SOURCES, type GameInfo } from "./metadata";

const CREDITS_FILE = "/docs/game-credits.txt";

function GameGuide({ game }: { game: GameInfo }) {
  return (
    <>
      <h2 id="how-to-play">How to play {game.name}</h2>
      <ul>
        {game.rules.map((rule) => (
          <li key={rule}>{rule}</li>
        ))}
      </ul>
      <h3>Controls</h3>
      <p>{game.controls}</p>
      <h3>Credits</h3>
      {game.sources.length === 0 ? (
        <p>Written for this site. Nothing you do in the game leaves your device.</p>
      ) : (
        <>
          <p>This game is built with open-source work, changed to fit this site:</p>
          <ul>
            {game.sources.map((id) => (
              <li key={id}>
                <a href={SOURCES[id].url} rel="noopener">
                  {SOURCES[id].title}
                </a>{" "}
                by {SOURCES[id].author}, {SOURCES[id].licence} licence
              </li>
            ))}
          </ul>
          <p>
            <a href={CREDITS_FILE}>Full licence texts</a>. Nothing you do in the game leaves your device.
          </p>
        </>
      )}
    </>
  );
}

export const gameEntries: ToolEntry[] = GAMES.map((game) => ({
  metadata: {
    name: game.name,
    description: game.description,
    category: "games",
    slug: game.slug,
    keywords: [...game.keywords, `${game.name.toLowerCase()} online free`, "game"],
    hideHeader: true,
  },
  component: GamePlayer,
  content: () => <GameGuide game={game} />,
}));

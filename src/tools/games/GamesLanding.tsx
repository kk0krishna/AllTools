"use client";

import { useState } from "react";
import Link from "next/link";
import { ART } from "./art";
import { GAMES, GENRES, playersLabel, type GameInfo, type Genre } from "./metadata";

type GenreFilter = Genre | "all";
type PlayersFilter = 0 | 1 | 2;

const GENRE_FILTERS: [GenreFilter, string][] = [["all", "All games"], ...(Object.entries(GENRES) as [Genre, string][])];
const PLAYER_FILTERS: [PlayersFilter, string][] = [[0, "Any"], [1, "1 player"], [2, "2 players"]];

const fits = (game: GameInfo, genre: GenreFilter, players: PlayersFilter) =>
  (genre === "all" || game.genre === genre) && (players === 0 || game.players.includes(players));

/** Every game as a wall of cells, narrowed by kind and by number of players. */
export function GamesLanding() {
  const [genre, setGenre] = useState<GenreFilter>("all");
  const [players, setPlayers] = useState<PlayersFilter>(0);
  const visible = GAMES.filter((game) => fits(game, genre, players));

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-4">
        <div role="group" aria-label="Kind of game" className="flex flex-wrap gap-2">
          {GENRE_FILTERS.map(([id, label]) => (
            <button key={id} type="button" className="chip" aria-pressed={genre === id} onClick={() => setGenre(id)}>
              {label}
              <span className="chip__count">{GAMES.filter((game) => fits(game, id, players)).length}</span>
            </button>
          ))}
        </div>
        <div role="group" aria-label="Number of players" className="flex flex-wrap gap-2">
          {PLAYER_FILTERS.map(([id, label]) => (
            <button key={id} type="button" className="chip" aria-pressed={players === id} onClick={() => setPlayers(id)}>
              {label}
            </button>
          ))}
        </div>
      </div>

      <p aria-live="polite" className="sr-only">
        Showing {visible.length} games
      </p>
      {visible.length === 0 ? (
        <p className="mt-8 border-y border-border py-10 text-muted-foreground">No {genre === "all" ? "" : `${GENRES[genre].toLowerCase()} `}games for that number of players yet.</p>
      ) : (
        <ul className="mt-8 grid grid-cols-2 border-t border-l border-border md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
          {visible.map((game) => (
            <li key={game.slug} className="border-r border-b border-border">
              <Link href={`/tools/games/${game.slug}`} className="group relative flex h-full flex-col gap-4 overflow-hidden p-4 hover:bg-card sm:p-5">
                <span
                  aria-hidden
                  className="absolute inset-x-0 bottom-0 h-1 origin-left scale-x-0 bg-signal transition-transform duration-[var(--dur-m)] ease-[var(--ease-beat)] group-hover:scale-x-100 group-focus-visible:scale-x-100"
                />
                {/* Our own drawings from art.ts, never outside text. */}
                <svg
                  aria-hidden
                  viewBox="0 0 64 64"
                  className="size-20 transition-transform duration-[var(--dur-m)] ease-[var(--ease-beat)] group-hover:-translate-y-1 sm:size-24"
                  dangerouslySetInnerHTML={{ __html: ART[game.slug] }}
                />
                <span className="mt-auto">
                  <span className="block font-heading text-lg leading-tight font-semibold tracking-tight">{game.name}</span>
                  <span className="mt-1 line-clamp-2 text-sm text-muted-foreground max-sm:hidden">{game.description}</span>
                  <span className="meta mt-2 block">
                    {GENRES[game.genre]} · {playersLabel(game)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

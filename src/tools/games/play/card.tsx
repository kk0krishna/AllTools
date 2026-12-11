"use client";

import { cn } from "@/lib/utils";
import { cardName, isRed, rankText, SUITS, suitOf, type Card } from "../logic/cards";

const FACE = "relative aspect-[5/7] w-full rounded-md border text-left shadow-sm transition-transform";

interface PlayingCardProps {
  /** Null shows the back. */
  card: Card | null;
  selected?: boolean;
  disabled?: boolean;
  onPress?: () => void;
  className?: string;
  /** Spread on the button, for arrow-key movement. */
  nav?: Record<string, unknown>;
}

/** Cards keep a white face in the dark theme, as on a real table. */
export function PlayingCard({ card, selected, disabled, onPress, className, nav }: PlayingCardProps) {
  const face =
    card === null ? (
      <span aria-hidden className="absolute inset-1 rounded-sm bg-[repeating-linear-gradient(45deg,#8d1620_0_4px,#a51c27_4px_8px)]" />
    ) : (
      <span aria-hidden className={isRed(card) ? "text-[#c4161c]" : "text-[#111614]"}>
        <span className="absolute top-1 left-1 grid justify-items-center text-[clamp(0.7rem,24cqw,1.15rem)] leading-none font-bold">
          {rankText(card)}
          <span className="text-[0.9em]">{SUITS[suitOf(card)]}&#xFE0E;</span>
        </span>
        <span className="absolute right-1.5 bottom-1 text-[clamp(1.1rem,50cqw,2.6rem)] leading-none">{SUITS[suitOf(card)]}&#xFE0E;</span>
      </span>
    );
  const look = cn(FACE, "[container-type:inline-size] border-[#b9bdb5] bg-[#fffefb]", selected && "-translate-y-1 ring-3 ring-signal", className);
  if (!onPress) {
    return (
      <span role="img" aria-label={card === null ? "Face-down card" : cardName(card)} className={cn(look, "block")}>
        {face}
      </span>
    );
  }
  return (
    <button
      type="button"
      {...nav}
      aria-label={card === null ? "Face-down card" : cardName(card)}
      aria-pressed={selected}
      aria-disabled={disabled}
      onClick={onPress}
      className={cn(look, "touch-manipulation focus-visible:z-30 focus-visible:outline-offset-1", disabled && "brightness-[0.87]")}
    >
      {face}
    </button>
  );
}

export function EmptySlot({ label, sign, onPress }: { label: string; sign?: string; onPress: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onPress}
      className="grid aspect-[5/7] w-full place-items-center rounded-md border-2 border-dashed border-border text-2xl text-muted-foreground/60"
    >
      <span aria-hidden>{sign}</span>
    </button>
  );
}

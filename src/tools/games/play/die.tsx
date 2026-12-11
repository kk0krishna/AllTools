import { cn } from "@/lib/utils";

/** Places of the pips on a 3 by 3 grid, for one to six. */
const PIPS = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];

export function Die({ value, className }: { value: number; className?: string }) {
  return (
    <span role="img" aria-label={`Die showing ${value}`} className={cn("relative block aspect-square w-12 rounded-[18%] border border-black/25 bg-[#fffefb] shadow-[inset_0_-3px_4px_rgb(0_0_0/0.12)]", className)}>
      <span className="absolute inset-[13%] grid grid-cols-3 grid-rows-3">
        {Array.from({ length: 9 }, (_, spot) => (
          <span key={spot} className={cn("size-[74%] place-self-center rounded-full", PIPS[value - 1]?.includes(spot) && "bg-[#111614]")} />
        ))}
      </span>
    </span>
  );
}

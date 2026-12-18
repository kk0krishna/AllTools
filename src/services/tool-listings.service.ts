/** The site's own list of tools, written at build time. Resolves to a `Result` and never throws. */
import { AppError, fail, ok, toAppError, type Result } from "@/lib/errors";
import type { ToolListing } from "@/tools/listing";

export async function fetchToolListings(): Promise<Result<ToolListing[]>> {
  try {
    const response = await fetch("/tool-index.json");
    if (!response.ok) return fail(new AppError("network", `The tool list answered ${response.status}`));
    return ok((await response.json()) as ToolListing[]);
  } catch (error) {
    return fail(toAppError(error, "network"));
  }
}

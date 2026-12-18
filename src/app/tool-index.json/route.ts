import { getListings } from "@/tools/catalog";

export const dynamic = "force-static";

/** The list behind search and the home page index, fetched once by the browser. */
export function GET() {
  return Response.json(getListings());
}

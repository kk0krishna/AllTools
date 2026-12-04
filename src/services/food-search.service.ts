/**
 * Food search service powered by Open Food Facts (ODbL open food database).
 *
 * Uses Search-a-licious (`search.openfoodfacts.org`, CORS-enabled) to find
 * matching products or barcodes, then fetches exact nutriments per 100 g from
 * `world.openfoodfacts.org/api/v2/product/{code}.json`.
 */
import { httpClient } from "@/lib/api/http-client";
import { AppError, fail, ok, type Result } from "@/lib/errors";

export interface OnlineFoodResult {
  code: string;
  name: string;
  brand?: string;
  servingLabel?: string;
  servingGrams?: number;
  kcalPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
}

interface SearchHit {
  code?: string;
  product_name?: string;
  product_name_en?: string;
  brands?: string[] | string;
  serving_size?: string;
  serving_quantity?: number | string;
}

interface SearchResponse {
  hits?: SearchHit[];
}

interface ProductNutriments {
  "energy-kcal_100g"?: number;
  "energy-kcal"?: number;
  "energy-kj_100g"?: number;
  proteins_100g?: number;
  carbohydrates_100g?: number;
  fat_100g?: number;
}

interface ProductV2Response {
  status?: number;
  code?: string;
  product?: {
    code?: string;
    product_name?: string;
    product_name_en?: string;
    brands?: string;
    serving_size?: string;
    serving_quantity?: number | string;
    nutriments?: ProductNutriments;
  };
}

function parseServingGrams(servingSize?: string, servingQuantity?: number | string): number | undefined {
  const q = Number(servingQuantity);
  if (Number.isFinite(q) && q > 0 && q <= 2000) return q;
  if (!servingSize) return undefined;
  const match = servingSize.match(/(\d+(?:\.\d+)?)\s*(?:g|ml)\b/i);
  if (!match) return undefined;
  const val = Number(match[1]);
  return Number.isFinite(val) && val > 0 && val <= 2000 ? val : undefined;
}

function normalizeProduct(
  code: string,
  productName: string | undefined,
  brandRaw: string | string[] | undefined,
  servingSize: string | undefined,
  servingQuantity: number | string | undefined,
  nutriments: ProductNutriments | undefined,
): OnlineFoodResult | null {
  if (!nutriments) return null;
  let kcal = Number(nutriments["energy-kcal_100g"] ?? nutriments["energy-kcal"]);
  if ((!Number.isFinite(kcal) || kcal <= 0) && Number.isFinite(Number(nutriments["energy-kj_100g"]))) {
    kcal = Number(nutriments["energy-kj_100g"]) / 4.184;
  }
  const protein = Number(nutriments.proteins_100g ?? 0);
  const carbs = Number(nutriments.carbohydrates_100g ?? 0);
  const fat = Number(nutriments.fat_100g ?? 0);

  if (!Number.isFinite(kcal) || kcal <= 0) return null;

  const brand = Array.isArray(brandRaw)
    ? brandRaw[0]?.replace(/^[a-z]{2}:/, "")
    : brandRaw;

  return {
    code,
    name: (productName || "Packaged Product").trim(),
    brand: brand?.trim() || undefined,
    servingLabel: servingSize?.trim() || undefined,
    servingGrams: parseServingGrams(servingSize, servingQuantity),
    kcalPer100g: Math.round(kcal),
    proteinPer100g: Number(Math.max(0, protein).toFixed(1)),
    carbsPer100g: Number(Math.max(0, carbs).toFixed(1)),
    fatPer100g: Number(Math.max(0, fat).toFixed(1)),
  };
}

export async function lookupFoodByBarcode(
  barcode: string,
  signal?: AbortSignal,
): Promise<Result<OnlineFoodResult>> {
  const clean = barcode.replace(/\D/g, "");
  if (clean.length < 6) {
    return fail(new AppError("validation", "Barcode must be at least 6 digits."));
  }

  const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(
    clean,
  )}.json?fields=code,product_name,product_name_en,brands,serving_size,serving_quantity,nutriments`;

  const res = await httpClient.get<ProductV2Response>(url, { signal, timeoutMs: 10_000 });
  if (!res.ok) return res;

  const prod = res.data.product;
  if (!prod || res.data.status === 0) {
    return fail(new AppError("http", "Product barcode not found in Open Food Facts."));
  }

  const normalized = normalizeProduct(
    prod.code || clean,
    prod.product_name_en || prod.product_name,
    prod.brands,
    prod.serving_size,
    prod.serving_quantity,
    prod.nutriments,
  );

  if (!normalized) {
    return fail(new AppError("http", "This product has incomplete nutrition facts."));
  }
  return ok(normalized);
}

export async function searchOnlineFoods(
  query: string,
  signal?: AbortSignal,
): Promise<Result<OnlineFoodResult[]>> {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return fail(new AppError("validation", "Enter at least 2 characters to search online."));
  }

  // If user pasted a numeric barcode, look it up directly
  if (/^\d{6,14}$/.test(trimmed)) {
    const single = await lookupFoodByBarcode(trimmed, signal);
    return single.ok ? ok([single.data]) : single;
  }

  const searchUrl = new URL("https://search.openfoodfacts.org/search");
  searchUrl.searchParams.set("q", trimmed);
  searchUrl.searchParams.set("page_size", "6");

  const searchRes = await httpClient.get<SearchResponse>(searchUrl.toString(), {
    signal,
    timeoutMs: 10_000,
  });
  if (!searchRes.ok) return searchRes;

  const hits = (searchRes.data.hits ?? []).filter((h) => Boolean(h.code)).slice(0, 5);
  if (hits.length === 0) return ok([]);

  // Fetch exact per-100g nutriments for top matches in parallel
  const details = await Promise.all(
    hits.map(async (hit) => {
      const code = String(hit.code);
      const res = await lookupFoodByBarcode(code, signal);
      if (res.ok) return res.data;
      return null;
    }),
  );

  return ok(details.filter((item): item is OnlineFoodResult => item !== null));
}

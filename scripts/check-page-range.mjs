// Self-check for the PDF toolkit page-range parser. Run: node scripts/check-page-range.mjs
// (Node 23.6+ strips TypeScript types natively.)
import assert from "node:assert/strict";
import { parsePageRange } from "../src/tools/everyday/pdf-toolkit/page-range.ts";

assert.deepEqual(parsePageRange("1", 5), [0]);
assert.deepEqual(parsePageRange("1-3, 5", 5), [0, 1, 2, 4]);
assert.deepEqual(parsePageRange("4-", 5), [3, 4]);
assert.deepEqual(parsePageRange("-2", 5), [0, 1]);
assert.deepEqual(parsePageRange("3-1", 5), [2, 1, 0]);
assert.deepEqual(parsePageRange("2 1;3", 3), [1, 0, 2]);
assert.throws(() => parsePageRange("", 5), /at least one/);
assert.throws(() => parsePageRange("6", 5), /does not exist/);
assert.throws(() => parsePageRange("0", 5), /does not exist/);
assert.throws(() => parsePageRange("a", 5), /not a page/);
assert.throws(() => parsePageRange("-", 5), /not a page/);
console.log("page-range: all checks passed");

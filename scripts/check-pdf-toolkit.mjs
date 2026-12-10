// Self-check for the pure logic of the PDF toolkit. Run: node scripts/check-pdf-toolkit.mjs
// (Node 23.6+ strips TypeScript types natively.)
import assert from "node:assert/strict";
import { bookletOrder, parseOutline, serializeOutline } from "../src/tools/everyday/pdf-toolkit/lib/booklet.ts";
import { diffLines } from "../src/tools/everyday/pdf-toolkit/lib/diff.ts";
import { checkInvoice, emptyParty, invoiceHtml, toCii, totalsOf, validIban } from "../src/tools/everyday/pdf-toolkit/lib/invoice.ts";
import { cellValue, textOf, toBlocks, toGrid } from "../src/tools/everyday/pdf-toolkit/lib/layout.ts";
import { formatPageRange, parsePageRange, partsBySize, partsFromCuts } from "../src/tools/everyday/pdf-toolkit/page-range.ts";
import { rtfEscape, rtfToHtml } from "../src/tools/everyday/pdf-toolkit/lib/rtf.ts";

// Booklet: 5 pages need 2 sheets (4 sides), missing pages are blank
assert.deepEqual(bookletOrder(4), [[3, 0], [1, 2]]);
assert.deepEqual(bookletOrder(5), [[-1, 0], [1, -1], [-1, 2], [3, 4]]);

// Page picker: clicks and typed ranges say the same thing; order is kept
assert.equal(formatPageRange([0, 1, 2, 4]), "1-3, 5");
assert.equal(formatPageRange([2, 0, 1]), "3, 1-2");
assert.deepEqual(parsePageRange(formatPageRange([4, 3, 0]), 5), [4, 3, 0]);
assert.equal(formatPageRange([]), "");
// Splitting: cut positions, a cut after the last page changes nothing, parts stay under the size limit
assert.deepEqual(partsFromCuts([1, 3], 6), ["1-2", "3-4", "5-6"]);
assert.deepEqual(partsFromCuts([5], 6), ["1-6"]);
assert.deepEqual(partsBySize([3, 3, 3, 9, 1], 6), ["1-2", "3-3", "4-4", "5-5"]);

// Bookmarks
assert.deepEqual(parseOutline("1 Intro\n  2 Sub\n3 End", 3).map((e) => [e.page, e.title, e.level]), [[1, "Intro", 0], [2, "Sub", 1], [3, "End", 0]]);
assert.equal(serializeOutline(parseOutline("1 Intro\n  2 Sub\n3 End", 3)), "1 Intro\n  2 Sub\n3 End");
assert.equal(parseOutline("      1 Deep first line", 1)[0].level, 0);
assert.throws(() => parseOutline("9 Nope", 3), /does not exist/);
assert.throws(() => parseOutline("Intro", 3), /start each line/);

// Text diff
assert.deepEqual(diffLines(["a", "b", "c"], ["a", "x", "c"]), [{ kind: "removed", text: "b" }, { kind: "added", text: "x" }]);
assert.deepEqual(diffLines(["a"], ["a"]), []);
assert.deepEqual(diffLines([], ["n"]), [{ kind: "added", text: "n" }]);

// Layout
const piece = (text, x, y, width, size = 10, extra = {}) => ({ text, x, y, width, size, bold: false, italic: false, eol: false, ...extra });
const blocks = toBlocks([
  piece("Title", 0, 20, 60, 24), piece("A long first line that wraps exam-", 0, 60, 200), piece("ple here.", 0, 72, 50), piece("• item", 0, 100, 40),
], 10);
assert.deepEqual(blocks.map((b) => [b.level, b.bullet, textOf(b.runs)]), [[1, false, "Title"], [0, false, "A long first line that wraps example here."], [0, true, "item"]]);
assert.deepEqual(toGrid([
  piece("Report of the whole year", 0, 10, 300), piece("Name", 0, 30, 30), piece("Qty", 100, 30, 20), piece("Pen", 0, 45, 20), piece("12", 105, 45, 10), piece("7", 106, 60, 5),
]), [["Report of the whole year", ""], ["Name", "Qty"], ["Pen", "12"], ["", "7"]]);
assert.equal(cellValue("1,234.50"), 1234.5);
assert.equal(cellValue("12,34,567"), 1234567);
assert.equal(cellValue("007"), "007");
assert.equal(cellValue("2026-12-09"), "2026-12-09");

// RTF
assert.equal(rtfEscape("a{b}\\é\t"), "a\\{b\\}\\\\\\u233?\\tab ");
const html = rtfToHtml("{\\rtf1\\ansi\\ansicpg1252{\\fonttbl{\\f0 Arial;}}\\b Hi\\b0  \\'e9 \\u2361?<x>\\par{\\*\\secret hide}done}");
assert.match(html, /<b>Hi<\/b>/);
assert.match(html, /é/);
assert.match(html, /ह/);
assert.match(html, /&lt;x&gt;/);
assert.ok(!html.includes("Arial") && !html.includes("hide") && !html.includes("?"));
assert.throws(() => rtfToHtml("hello"), /not an RTF/);

// Invoice
const party = { ...emptyParty(), name: "A <b>&</b> Co", country: "IN", taxId: "T1" };
const inv = { number: "1", date: "2026-12-09", due: "", currency: "INR", seller: party, buyer: party, iban: "", note: "", lines: [{ name: "X", quantity: 3, price: 33.33, tax: 18 }, { name: "Y", quantity: 1, price: 10, tax: 0 }] };
assert.deepEqual(totalsOf(inv), { lines: [99.99, 10], net: 109.99, taxes: [{ rate: 0, base: 10, amount: 0 }, { rate: 18, base: 99.99, amount: 18 }], tax: 18, gross: 127.99 });
assert.equal(totalsOf({ lines: [{ name: "r", quantity: 1, price: 1.005, tax: 0 }] }).gross, 1.01);
assert.deepEqual(checkInvoice(inv), []);
assert.equal(checkInvoice({ ...inv, number: "", buyer: emptyParty() }).length, 3);
assert.ok(toCii(inv).includes("A &lt;b&gt;&amp;&lt;/b&gt; Co") && !invoiceHtml(inv).includes("<b>&</b>"));
assert.ok(validIban("DE89 3704 0044 0532 0130 00") && !validIban("DE89 3704 0044 0532 0130 01"));
console.log("pdf-toolkit: all checks passed");

// Self-check for csv.ts. Run: node src/tools/office/spreadsheet/csv.check.ts
import assert from "node:assert/strict";
import { parseCsv, toCsv } from "./csv.ts";

assert.deepEqual(parseCsv("a,b\r\n1,2\n"), [["a", "b"], ["1", "2"]]);
assert.deepEqual(parseCsv('"x, y","he said ""hi""",\n"multi\nline",z'), [["x, y", 'he said "hi"', ""], ["multi\nline", "z"]]);
assert.deepEqual(parseCsv("﻿only"), [["only"]]);
assert.deepEqual(parseCsv(""), []);
assert.deepEqual(parseCsv("a;b", ";"), [["a", "b"]]);

const rows = [["name", "note"], ["Ann", 'says "ok", then\nleaves'], [1, null]];
assert.equal(toCsv(rows), 'name,note\r\nAnn,"says ""ok"", then\nleaves"\r\n1,');
assert.deepEqual(parseCsv(toCsv(rows)), [["name", "note"], ["Ann", 'says "ok", then\nleaves'], ["1", ""]]);

console.log("csv.check: ok");

// Self-check for parse-captions.ts. Run: node src/tools/developer/youtube-transcript/lib/parse-captions.check.ts
import assert from "node:assert/strict";
import { parseAnyTranscript, parseClock } from "./parse-captions.ts";
import { concat, isSilent, quietestCut } from "./audio-chunks.ts";

assert.equal(parseClock("1:02:03"), 3723);
assert.equal(parseClock("00:00:01,500"), 1.5);

// YouTube "Show transcript" copy: stamp line, spoken-time line, text
const panel = "0:00\n0 seconds\nhello everyone\n0:05\n5 seconds\nwelcome back\n1:02:03\n1 hour, 2 minutes, 3 seconds\nthe end";
const a = parseAnyTranscript(panel);
assert.deepEqual(a.map((s) => [s.start, s.text]), [[0, "hello everyone"], [5, "welcome back"], [3723, "the end"]]);
assert.equal(a[0].end, 5);

// One-line stamps with a wrapped continuation
const inline = parseAnyTranscript("[0:01] first line\ncontinues here\n0:09 second");
assert.deepEqual(inline.map((s) => [s.start, s.text]), [[1, "first line continues here"], [9, "second"]]);

// SRT with comma milliseconds, and a repeated rolling line merged
const srt = parseAnyTranscript("1\n00:00:01,000 --> 00:00:02,500\nHi <i>there</i>\n\n2\n00:00:02,500 --> 00:00:04,000\nHi there\n\n3\n00:00:04,000 --> 00:00:05,000\nBye", "x.srt");
assert.deepEqual(srt.map((s) => [s.start, s.end, s.text]), [[1, 4, "Hi there"], [4, 5, "Bye"]]);

// VTT detected from content
assert.equal(parseAnyTranscript("WEBVTT\n\n00:00.000 --> 00:01.000 align:start\nYo").at(0)?.text, "Yo");

// No stamps: paragraphs
assert.deepEqual(parseAnyTranscript("para one\nline two\n\npara two").map((s) => s.text), ["para one line two", "para two"]);

// Audio chunking: cut lands in the silent gap, silence detected
const sr = 1000;
const tone = (n: number) => Float32Array.from({ length: n }, (_, i) => Math.sin(i) * 0.5);
const buf = concat([tone(3000), new Float32Array(400), tone(1000)]);
const cut = quietestCut(buf, sr);
assert.ok(cut > 3000 && cut < 3400, `cut ${cut} should be in the gap`);
assert.equal(isSilent(new Float32Array(100)), true);
assert.equal(isSilent(tone(100)), false);

console.log("parse-captions.check: ok");

// Self-check for lib.ts. Run: node src/tools/everyday/instagram-post-inspector/lib.check.ts
import assert from "node:assert/strict";
import { analyzeCaption, parseInstagramLink, shortcodeToMediaId } from "./lib.ts";

// The world-record egg post, published 2019-01-04
const egg = parseInstagramLink("https://www.instagram.com/p/BsOGulcndj-/?utm_source=ig_web_copy_link");
assert.equal(egg?.kind, "post");
assert.equal(egg?.mediaId, "1949525278281554174");
assert.equal(egg?.postedAt?.toISOString().slice(0, 10), "2019-01-04");
assert.equal(egg?.embedUrl, "https://www.instagram.com/p/BsOGulcndj-/embed/captioned/");

const reel = parseInstagramLink("instagram.com/someone/reel/BsOGulcndj-");
assert.deepEqual([reel?.kind, reel?.username, reel?.permalink], ["reel", "someone", "https://www.instagram.com/reel/BsOGulcndj-/"]);
assert.equal(parseInstagramLink("https://www.instagram.com/reels/BsOGulcndj-/")?.kind, "reel");
assert.equal(parseInstagramLink("BsOGulcndj-")?.mediaId, "1949525278281554174");
assert.equal(parseInstagramLink("https://www.instagram.com/stories/nasa/1949525278281554174/")?.postedAt?.getUTCFullYear(), 2019);
assert.equal(parseInstagramLink("https://www.instagram.com/nasa/")?.kind, "profile");
assert.equal(parseInstagramLink("https://example.com/p/BsOGulcndj-/"), null);
assert.equal(parseInstagramLink("https://www.instagram.com/explore/"), null);
assert.equal(shortcodeToMediaId("bad*code"), undefined);

const c = analyzeCaption("Sunset run 🌅 with @a.b and @c.\nhttps://x.co/1\n.\n.\n#run #Run #sunset_vibes #run");
assert.deepEqual(c.hashtags, ["#run", "#Run", "#sunset_vibes"]);
assert.deepEqual(c.mentions, ["@a.b", "@c"]);
assert.deepEqual(c.links, ["https://x.co/1"]);
assert.equal(c.emojis, 1);
assert.equal(c.withoutHashtags, "Sunset run 🌅 with @a.b and @c.\nhttps://x.co/1");
assert.equal(analyzeCaption("").lines, 0);

console.log("instagram lib.check: ok");

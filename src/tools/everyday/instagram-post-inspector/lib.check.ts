// Self-check for lib.ts. Run: node src/tools/everyday/instagram-post-inspector/lib.check.ts
import assert from "node:assert/strict";
import { analyzeCaption, mergeSlices, parseEmbedText, parseInstagramLink, shortcodeToMediaId } from "./lib.ts";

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

// OCR text as the captioned embed renders it (with typical icon junk)
const ocr = [
  "world_record_egg View profile",
  "1.2M followers",
  "View more on Instagram",
  "Q VY A",
  "60,163,934 likes",
  "world_record_egg",
  "Let's set a world record together and get the most liked",
  "post on Instagram. We got this 🙌",
  "#LikeTheEgg #EggSoldiers #EggGang",
  "View all 3,758,922 comments",
  "Add a comment...",
].join("\n");
const r = parseEmbedText(ocr);
assert.equal(r.username, "world_record_egg");
assert.equal(r.likes, "60,163,934");
assert.equal(r.comments, "3,758,922");
assert.equal(r.caption, "Let's set a world record together and get the most liked\npost on Instagram. We got this 🙌\n#LikeTheEgg #EggSoldiers #EggGang");
// Hidden likes, caption inline after the handle
const r2 = parseEmbedText("nasa View profile\nView more on Instagram\nnasa Hello from orbit #space\nAdd a comment...");
assert.deepEqual([r2.username, r2.likes, r2.caption], ["nasa", undefined, "Hello from orbit #space"]);
assert.equal(parseEmbedText("nothing useful").caption, "");
assert.equal(parseEmbedText("12 likes\nBeautiful\nday out\nAdd a comment...").caption, "Beautiful\nday out");

// Real Tesseract output from a screenshot of the egg embed (enlarged 2.6x)
const real = parseEmbedText(
  "View more on Instagram\n\noQdg N\n\n60,163,690 likes\n\nworld _record_egg\n\nLet's set a world record together and get the most liked post on\n\nInstagram. Beating the current world record held by Kylie Jenner\n\n(18 million)! We got this #4\n\n#LikeThetgg #EggSoldiers #EggGang\n\nView all 3,758,919 comments\n\nAdd a comment... ©\nVEE ———————",
);
assert.equal(real.username, "world_record_egg");
assert.equal(real.likes, "60,163,690");
assert.equal(real.comments, "3,758,919");
assert.ok(real.caption.startsWith("Let's set a world record together"), real.caption);
assert.ok(real.caption.endsWith("#LikeThetgg #EggSoldiers #EggGang"));
assert.deepEqual(analyzeCaption(real.caption).hashtags, ["#LikeThetgg", "#EggSoldiers", "#EggGang"]);

assert.equal(mergeSlices(["a\nb\nc", "b\nc\nd", "", "e"]), "a\nb\nc\nd\ne");

console.log("instagram lib.check: ok");

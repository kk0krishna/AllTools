import React from "react";
import { ToolEntry } from "@/tools/registry";
import { InstagramPostInspector } from "./index";

export const instagramPostInspectorEntry: ToolEntry = {
  metadata: {
    name: "Instagram Post Inspector",
    description:
      "Paste an Instagram post or reel link to preview it, see its exact posting date and media ID, and pull hashtags, mentions and counts from the caption.",
    category: "everyday",
    slug: "instagram-post-inspector",
    keywords: [
      "instagram caption",
      "instagram post details",
      "instagram reel info",
      "instagram post date",
      "instagram media id",
      "hashtag extractor",
      "instagram embed code",
      "caption character counter",
    ],
  },
  component: InstagramPostInspector,
  content: () => (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold mb-4">What this tool shows</h2>
        <ul className="list-disc pl-5 space-y-2 text-muted-foreground">
          <li><strong>Live preview:</strong> the official Instagram embed with the caption, author and media, right on this page.</li>
          <li><strong>Posting date and media ID:</strong> worked out from the link itself, so they appear instantly and never fail.</li>
          <li><strong>Status:</strong> whether the post is public and embeddable, checked with Instagram&apos;s own embed service.</li>
          <li><strong>Caption tools:</strong> hashtags, mentions, links, character count against the 2,200 limit, hashtag count against the 30 limit, and one-click copies with or without hashtags.</li>
        </ul>
      </div>
      <div className="bg-muted/50 p-4 rounded-lg border border-border/50">
        <h4 className="font-semibold mb-2">How the caption is read</h4>
        <p className="text-sm text-muted-foreground">
          Instagram does not let other websites read post text directly. Press <strong>Read caption &amp; likes automatically</strong>:
          your browser asks once to share this tab, and the tool reads the text the embed shows (caption, likes, comment count) with
          on-device text recognition. Nothing is uploaded. Emojis may come out wrong, so check before copying; you can also paste the
          caption yourself. Private posts, stories and profiles cannot be embedded.
        </p>
      </div>
    </div>
  ),
};

import { createFileRoute } from "@tanstack/react-router";

import { texts } from "@/texts";

import { buildRobotsTxt } from "@/lib/robots";

export const Route = createFileRoute("/robots.txt")({
  server: {
    handlers: {
      GET: () =>
        new Response(buildRobotsTxt({ siteUrl: texts.siteUrl }), {
          headers: {
            "content-type": "text/plain; charset=utf-8",
            "cache-control": "public, max-age=3600",
          },
        }),
    },
  },
});

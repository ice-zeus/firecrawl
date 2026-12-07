// PULSE-MOD-BEGIN PULSE-020 2026-12-07 — Pulse: the forwarded prefix reaches absolute links only when it is one plain segment.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  pulseForwardedPrefix,
  pulsePublicOrigin,
} from "../../lib/pulse-public-origin";

function request(headers: Record<string, string | undefined>) {
  return {
    protocol: "https",
    host: "api.pulse.example",
    get: (name: string) => headers[name.toLowerCase()],
  };
}

describe("Pulse public origin", () => {
  it("keeps the native origin without the header", () => {
    const req = request({});
    expect(pulseForwardedPrefix(req)).toBe("");
    expect(pulsePublicOrigin(req)).toBe("https://api.pulse.example");
  });

  it.each(["/firecrawl", "/fc", "/firecrawl-2", "/v2"])(
    "appends the valid prefix %s",
    prefix => {
      const req = request({ "x-forwarded-prefix": prefix });
      expect(pulsePublicOrigin(req)).toBe(`https://api.pulse.example${prefix}`);
    },
  );

  it.each([
    "",
    "/",
    "firecrawl",
    "/firecrawl/",
    "/firecrawl/v2",
    "/Firecrawl",
    "/fire_crawl",
    "/fire crawl",
    "/firecrawl?x=1",
    "/firecrawl#x",
    "/%2e%2e",
    "/..",
    "//evil.example",
    "/firecrawl\n",
    "/firecrawl, /other",
    "https://evil.example/firecrawl",
  ])("ignores the invalid prefix %j", prefix => {
    const req = request({ "x-forwarded-prefix": prefix });
    expect(pulseForwardedPrefix(req)).toBe("");
    expect(pulsePublicOrigin(req)).toBe("https://api.pulse.example");
  });

  it.each([
    "v1/batch-scrape.ts",
    "v1/crawl-status.ts",
    "v1/crawl.ts",
    "v2/agent-list.ts",
    "v2/batch-scrape.ts",
    "v2/crawl-status.ts",
    "v2/crawl.ts",
    "v2/monitor.ts",
    "v2/parse-upload.ts",
  ])("%s builds its absolute links from the public origin", file => {
    const source = readFileSync(
      join(__dirname, "../../controllers", file),
      "utf8",
    );
    expect(source).toContain("pulsePublicOrigin(req)");
    expect(source).not.toMatch(/req\.protocol\s*\}?:\/\//);
    expect(source).not.toMatch(/\$\{protocol\}:\/\//);
  });

  it("builds the links the controllers return under the prefix", () => {
    const req = request({ "x-forwarded-prefix": "/firecrawl" });
    expect(`${pulsePublicOrigin(req)}/v2/crawl/abc?skip=1`).toBe(
      "https://api.pulse.example/firecrawl/v2/crawl/abc?skip=1",
    );
    const next = new URL(`${pulsePublicOrigin(req)}/v2/monitor/m/checks/c`);
    next.searchParams.set("skip", "2");
    expect(next.toString()).toBe(
      "https://api.pulse.example/firecrawl/v2/monitor/m/checks/c?skip=2",
    );
  });
});
// PULSE-MOD-END PULSE-020

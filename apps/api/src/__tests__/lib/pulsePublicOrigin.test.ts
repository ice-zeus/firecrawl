// PULSE-MOD-BEGIN PULSE-020 2026-12-07 — Pulse: the forwarded prefix reaches absolute links only when it is one plain segment.
import { readdirSync, readFileSync } from "node:fs";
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

  it("keeps the native origin for a request object without get", () => {
    expect(pulsePublicOrigin({ protocol: "http", host: "api1:3002" })).toBe(
      "http://api1:3002",
    );
  });

  it.each(["/firecrawl", "/fc", "/firecrawl-2", "/fire_crawl"])(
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

  it("no controller builds an absolute link from the bare protocol and host", () => {
    const root = join(__dirname, "../../controllers");
    const files = readdirSync(root, { recursive: true, encoding: "utf8" })
      .filter(
        file =>
          file.endsWith(".ts") &&
          !file.endsWith(".test.ts") &&
          !file.includes("__tests__"),
      );
    expect(files.length).toBeGreaterThan(20);
    for (const file of files) {
      const source = readFileSync(join(root, file), "utf8");
      expect([file, /\$\{req\.protocol\}:\/\//.test(source)]).toEqual([file, false]);
      expect([file, /\$\{protocol\}:\/\//.test(source)]).toEqual([file, false]);
      expect([file, /`\/v[12]\/interact\//.test(source)]).toEqual([file, false]);
    }
  });

  it.each([
    "v1/batch-scrape.ts",
    "v1/crawl-status.ts",
    "v1/crawl.ts",
    "v2/agent-list.ts",
    "v2/batch-scrape.ts",
    "v2/browser.ts",
    "v2/crawl-status.ts",
    "v2/crawl.ts",
    "v2/monitor.ts",
    "v2/parse-upload.ts",
  ])("%s builds its links from the forwarded prefix", file => {
    const source = readFileSync(
      join(__dirname, "../../controllers", file),
      "utf8",
    );
    expect(source).toMatch(/pulse(PublicOrigin|ForwardedPrefix)\(req\)/);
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

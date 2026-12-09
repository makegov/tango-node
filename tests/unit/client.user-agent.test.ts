import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { TangoClient } from "../../src/client.js";
import { SDK_VERSION } from "../../src/version.js";

const { version } = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")) as { version: string };

function clientSending(options: { userAgent?: string } = {}): { client: TangoClient; headers: Array<Record<string, string>> } {
  const headers: Array<Record<string, string>> = [];
  const fetchImpl = (async (_url: string | URL, init?: RequestInit) => {
    headers.push(init?.headers as Record<string, string>);
    return { ok: true, status: 200, headers: new Headers(), text: async () => JSON.stringify({ version: "5.20.1", date: "d" }) };
  }) as unknown as typeof fetch;
  return { client: new TangoClient({ apiKey: "k", baseUrl: "http://localhost:8000", fetchImpl, retries: 0, ...options }), headers };
}

describe("User-Agent", () => {
  it("embeds package.json's version", () => {
    expect(SDK_VERSION).toBe(version);
  });

  it("sends tango-node/<version> by default", async () => {
    const { client, headers } = clientSending();
    await client.getVersion();
    expect(headers[0]["User-Agent"]).toBe(`tango-node/${version}`);
  });

  it("sends the caller's userAgent instead", async () => {
    const { client, headers } = clientSending({ userAgent: "my-app/1.2 tango-node" });
    await client.getVersion();
    expect(headers[0]["User-Agent"]).toBe("my-app/1.2 tango-node");
  });

  it("refuses an empty userAgent", () => {
    expect(() => clientSending({ userAgent: " " })).toThrow(RangeError);
  });
});

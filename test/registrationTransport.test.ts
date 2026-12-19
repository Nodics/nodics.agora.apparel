// @vitest-environment node
/** Verify launch configuration only. No server, certificates or keys required. */
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { loadBrowserTls } from "../vite.config";

describe("Apparel launch transport", () => {
  it("keeps no TLS material without a pair and rejects incomplete pairs", () => {
    expect(loadBrowserTls({})).toBeUndefined();
    expect(() => loadBrowserTls({ NODICS_HTTPS_CERT_FILE: "missing" })).toThrow(/both/);
    expect(() => loadBrowserTls({ NODICS_HTTPS_KEY_FILE: "missing" })).toThrow(/both/);
  });
  it("loads the two supplied files only into server options", () => {
    const path = fileURLToPath(new URL("../package.json", import.meta.url));
    const pair = loadBrowserTls({ NODICS_HTTPS_CERT_FILE: path, NODICS_HTTPS_KEY_FILE: path });
    expect(pair?.key.equals(pair.cert)).toBe(true);
  });
});

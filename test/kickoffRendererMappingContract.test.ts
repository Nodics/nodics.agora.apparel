import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

import "../src/composition/apparel";
import { agoraHomeContent } from "../src/cms/agoraHomeContent";
import { parseCmsResolvedPage } from "../src/cms/cmsContract";
import { runtimeConfig } from "../src/runtime/config";
import { storefrontPageRendererRegistry } from "../src/rendering/storefrontPageRendererRegistry";
import { storefrontRendererRegistry } from "../src/rendering/storefrontRendererRegistry";

const require = createRequire(import.meta.url);
const kickoffRoot =
  process.env.NODICS_KICKOFF_ROOT ||
  path.resolve(import.meta.dirname, "../../../nodics.kickoff");
const domain = "apparel" as const;

describe("Kickoff logical renderer mappings", () => {
  it("maps Apparel content keys to executable code in the Apparel frontend composition", () => {
    expect(fs.existsSync(kickoffRoot)).toBe(true);
    const title = domain[0].toUpperCase() + domain.slice(1);
    const manifest = require(
      path.join(
        kickoffRoot,
        "modules",
        `agora.${domain}`,
        "data",
        "manifest.json",
      ),
    );
    const sourceRoot =
      manifest.sections[`agora${title}ContentCatalog`].sourceRoot;
    const recordsRoot = path.join(
      kickoffRoot,
      "modules",
      `agora.${domain}`,
      "data",
      sourceRoot,
      "content",
      "records",
    );
    const data = require(
      path.join(recordsRoot, `agora${title}RendererData.js`),
    );
    const components = Object.values(require(
      path.join(recordsRoot, `agora${title}SharedComponentData.js`),
    )) as { code: string; typeCode: string; renderer: string; properties: { heading?: string } }[];
    for (const mapping of Object.values(data) as { code: string; renderer: string }[]) {
      if (mapping.code === "agoraCollectionIndexType") {
        const component = components.find(item => item.typeCode === mapping.code);
        expect(component?.renderer).toBe(mapping.renderer);
        expect(component?.properties.heading).toEqual(expect.any(String));
        const page = parseCmsResolvedPage({
          contractVersion: 0, site: runtimeConfig.siteCode, path: "/collections",
          channel: "web", locale: "en", page: {
            code: "collections", renderer: "agora.apparel.page.collections",
            rendererContractVersion: 1, rendererChannels: ["web"], rendererDeprecated: false,
            components: [{ ...component, slot: "main", index: 0, components: [] }],
          },
        });
        expect(agoraHomeContent(page, runtimeConfig).collectionIndex?.heading)
          .toBe(component?.properties.heading);
      } else {
        const registry = mapping.renderer.includes(".page.")
          ? storefrontPageRendererRegistry
          : storefrontRendererRegistry;
        expect(() => registry.resolve(mapping.renderer, domain)).not.toThrow();
      }
    }
  });
});

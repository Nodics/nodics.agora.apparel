import { createHash } from "node:crypto";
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
const domain = "apparel" as const;

/** Exercise the same renderer contract with either owner inputs or explicitly selected reference data. */
function rendererInputs() {
  if (import.meta.env.MODE !== "reference") {
    const component = {
      code: "collectionIndex",
      typeCode: "agoraCollectionIndexType",
      renderer: "agora.collectionIndex",
      properties: { heading: "Shop the collection" },
    };
    return {
      data: {
        card: { code: "agoraApparelProductCardType", renderer: "agora.apparel.product-card" },
        home: { code: "home", renderer: "agora.apparel.page.home" },
        listing: { code: "listing", renderer: "agora.apparel.page.productListing" },
        collections: { code: "collections", renderer: "agora.apparel.page.collections" },
        index: { code: component.typeCode, renderer: component.renderer },
      },
      components: [component],
    };
  }
  const kickoffRoot = process.env.NODICS_KICKOFF_ROOT;
  if (!kickoffRoot || !fs.existsSync(kickoffRoot))
    throw new Error("Select a checked-out reference project using NODICS_KICKOFF_ROOT");
  const title = domain[0].toUpperCase() + domain.slice(1);
  const dataRoot = path.resolve(kickoffRoot, "modules", `agora.${domain}`, "data");
  const manifest = JSON.parse(fs.readFileSync(path.join(dataRoot, "manifest.json"), "utf8"));
  const section = manifest.sections[`agora${title}ContentCatalog`];
  expect(manifest.module).toBe(`agora.${domain}`);
  expect(section).toMatchObject({
    kind: "DATA_RELEASE",
    dataType: "sample",
    destinationRole: "WCMS_STAGED",
  });
  function records(kind: string) {
    const relative = `${section.sourceRoot}/content/records/agora${title}${kind}Data.js`;
    const file = path.resolve(dataRoot, relative);
    expect(fs.realpathSync(file).startsWith(fs.realpathSync(dataRoot) + path.sep)).toBe(true);
    expect(createHash("sha256").update(fs.readFileSync(file)).digest("hex")).toBe(
      section.files[relative],
    );
    return Object.values(require(file));
  }
  // Shared CMS components are consumed by the page model. Only pages use the page registry.
  const shared = records("SharedRenderer") as { code: string; renderer: string }[];
  const pages = shared.filter((mapping) => mapping.renderer.startsWith("agora.page."));
  expect(pages.length).toBeGreaterThan(0);
  const data = [...records("Renderer"), ...pages];
  const components = records("SharedComponent") as {
    code: string;
    typeCode: string;
    renderer: string;
    properties: { heading?: string };
  }[];
  return { data, components };
}

describe("Apparel logical renderer mappings", () => {
  it("resolves each declared page and the collection index", () => {
    const { data, components } = rendererInputs();
    expect(Object.values(data)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ renderer: "agora.apparel.product-card" }),
        expect.objectContaining({ code: "agoraCollectionIndexType" }),
        ...["home", "collections", "productListing"].map((key) =>
          expect.objectContaining({ renderer: "agora.apparel.page." + key }),
        ),
      ]),
    );
    for (const mapping of Object.values(data) as { code: string; renderer: string }[]) {
      if (mapping.code === "agoraCollectionIndexType") {
        const component = components.find((item) => item.typeCode === mapping.code);
        expect(component?.renderer).toBe(mapping.renderer);
        expect(component?.properties.heading).toEqual(expect.any(String));
        const page = parseCmsResolvedPage({
          contractVersion: 0,
          site: runtimeConfig.siteCode,
          path: "/collections",
          channel: "web",
          locale: "en",
          page: {
            code: "collections",
            renderer: "agora.apparel.page.collections",
            rendererContractVersion: 1,
            rendererChannels: ["web"],
            rendererDeprecated: false,
            components: [{ ...component, slot: "main", index: 0, components: [] }],
          },
        });
        expect(agoraHomeContent(page, runtimeConfig).collectionIndex?.heading).toBe(
          component?.properties.heading,
        );
      } else {
        const registry = mapping.renderer.includes(".page.")
          ? storefrontPageRendererRegistry
          : storefrontRendererRegistry;
        expect(() => registry.resolve(mapping.renderer, domain)).not.toThrow();
      }
    }
  });
});

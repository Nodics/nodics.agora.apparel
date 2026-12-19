import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { saveAgoraCustomerSession } from "../src/customer/customerSession";
import { StorefrontPage } from "../src/pages/StorefrontPage";

async function enterTestCustomer(user: ReturnType<typeof userEvent.setup>) {
  await user.clear(screen.getByLabelText("First name"));
  await user.type(screen.getByLabelText("First name"), "Test");
  await user.clear(screen.getByLabelText("Last name"));
  await user.type(screen.getByLabelText("Last name"), "Customer");
}
async function enterTestShipping(user: ReturnType<typeof userEvent.setup>) {
  for (const [label, value] of [
    ["Address line 1", "Local test fixture"],
    ["City", "Dubai"],
    ["Region", "Dubai"],
    ["Postal code", "00000"],
    ["Country", "AE"],
  ]) {
    await user.clear(screen.getByLabelText(label));
    await user.type(screen.getByLabelText(label), value);
  }
}

function shippingMethodsResponse() {
  return jsonResponse({ data: { methods: [
    { code: "STANDARD", label: "Standard", price: "0.00", currency: "USD",
      promise: "3-5 business days", requiresAddress: true, returnEligible: true },
    { code: "EXPRESS", label: "Express", price: "12.00", currency: "USD",
      promise: "1-2 business days", requiresAddress: true, returnEligible: true },
    { code: "STORE_PICKUP", label: "Store Pickup", price: "0.00", currency: "USD",
      promise: "Ready for pickup", requiresAddress: false, returnEligible: true },
  ] } });
}

function checkoutPaymentMethodsResponse(cardAvailable = true) {
  return jsonResponse({
    data: {
      cartCode: "agora-cart-1",
      cartRevision: 1,
      methods: [
        ...(cardAvailable ? [{ code: "CARD", label: "Card", collectionMode: "OFFLINE_CARD_TEST" }] : []),
        { code: "CASH_ON_DELIVERY", label: "Cash on Delivery", collectionMode: "NONE" },
      ],
    },
  });
}

function jsonResponse(body: unknown) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

function cmsComponent(
  code: string,
  renderer: string,
  properties: Record<string, unknown>,
  index: number,
) {
  return {
    code,
    typeCode: `${code}Type`,
    active: true,
    renderer,
    rendererContractVersion: 1,
    rendererChannels: ["web"],
    rendererDeprecated: false,
    properties,
    slot: "main",
    index,
    components: [],
  };
}

function agoraCmsPageResponse() {
  return jsonResponse({
    result: {
      contractVersion: 0,
      site: "agora",
      path: "/",
      locale: "en",
      channel: "web",
      page: {
        code: "agoraHomePage",
        name: "Agora Home",
        renderer: "agora.page",
        rendererContractVersion: 1,
        rendererChannels: ["web"],
        rendererDeprecated: false,
        templateContract: {
          code: "agoraHomeTemplate",
          renderer: "agora.home",
          contractVersion: 1,
        },
        components: [
          cmsComponent(
            "agoraApparelGlobalHeader",
            "agora.header",
            {
              logoText: "NODICS",
              subtitle: "AGORA",
              rootCollectionCode: "agoraWomen",
              searchPlaceholder: "Search dresses, bags, shirts...",
              searchEnabled: true,
              cartPreviewEnabled: true,
              accountPreviewEnabled: true,
              wishlistPreviewEnabled: true,
              storefrontLabels: {
                quickAdd: "Quick Add",
                quickView: "Quick view",
                addToCart: "Add to cart",
                buyNow: "Buy it now",
                wishlist: "Wishlist",
                wishlisted: "Wishlisted",
                addToWishlist: "Add to wishlist",
                removeFromWishlist: "Remove from wishlist",
                compare: "Compare",
                comparing: "Comparing",
                removeFromCompare: "Remove from compare",
                colors: "Colors",
                size: "Size",
                quantity: "Quantity",
                availableColors: "Available colors",
                availableSizes: "Available sizes",
                selectColorPrefix: "Select",
                closeQuickAdd: "Close quick add",
                decreaseQuantity: "Decrease quantity",
                increaseQuantity: "Increase quantity",
                viewDetailsPrefix: "View details for",
                featuredProductsAriaLabel: "Featured products",
                bestSellingProductsAriaLabel: "Best selling products",
              },
              utilityLinks: [
                { label: "+1 315-666-6688", path: "tel:+13156666688" },
                {
                  label: "support@nodics.com",
                  path: "mailto:support@nodics.com",
                },
                { label: "Our Store", collectionCode: "agoraWomen" },
              ],
              preferences: [
                { label: "USD", path: "#currency" },
                { label: "English", path: "#language" },
              ],
              navigationItems: [
                { label: "Home", path: "/" },
                { label: "Shop", collectionCode: "agoraWomen", dropdown: true },
                { label: "New in", collectionCode: "agoraNewArrivals" },
                {
                  label: "Clothing",
                  collectionCode: "agoraWomenTops",
                  dropdown: true,
                },
                {
                  label: "Bags & Accessories",
                  collectionCode: "agoraWomenAccessories",
                },
              ],
            },
            0,
          ),
          cmsComponent(
            "agoraHomeHeroExperience",
            "agora.heroCarousel",
            {
              slides: [
                {
                  eyebrow: "Summer 2026 Collection",
                  title: "Fresh styles just in",
                  mediaCode: "agora-home-hero-summer-edit",
                  primaryAction: {
                    label: "Shop New",
                    collectionCode: "agoraWomen",
                  },
                  secondaryAction: {
                    label: "Explore Collection",
                    collectionCode: "agoraWomenAccessories",
                  },
                },
                {
                  eyebrow: "Find Your Signature Style",
                  title: "Find Your Signature Style",
                  mediaCode: "agora-home-hero-signature-style",
                  primaryAction: {
                    label: "Shop Sale",
                    collectionCode: "agoraWomenSale",
                  },
                  secondaryAction: {
                    label: "Shop New",
                    collectionCode: "agoraWomen",
                  },
                },
                {
                  eyebrow: "Mix & Match Layers",
                  title: "Mix & Match Layers",
                  mediaCode: "agora-home-hero-layered-edit",
                  primaryAction: {
                    label: "Shop New",
                    collectionCode: "agoraWomen",
                  },
                  secondaryAction: {
                    label: "Explore Collection",
                    collectionCode: "agoraWomenAccessories",
                  },
                },
              ],
            },
            1,
          ),
          cmsComponent(
            "agoraHomeServiceTicker",
            "agora.serviceTicker",
            {
              messages: [
                { label: "Free shipping on qualifying orders" },
                { label: "Returns are free within 14 days" },
              ],
            },
            2,
          ),
          cmsComponent(
            "agoraApparelCollectionIndexExperience",
            "agora.collectionIndex",
            {
              eyebrow: "Curated Apparel Edits",
              heading: "Collections you might like",
              summary:
                "Choose a category, brand-inspired edit, or seasonal collection.",
              primaryAction: { label: "Shop all products", path: "/shop" },
              secondaryAction: {
                label: "Start from featured edit",
                collectionCode: "agoraWomen",
              },
              heroMediaCode: "agora-home-hero-layered-edit",
              highlights: [
                {
                  label: "For shoppers",
                  title: "Start with intent",
                  text: "Browse by newness, clothing, dresses, bags, or accessory edits.",
                },
              ],
              footerNote: "Every edit resolves into indexed Commerce products.",
            },
            3,
          ),
          cmsComponent(
            "agoraApparelProductListingExperience",
            "agora.productListing",
            {
              eyebrow: "Shop the edit",
              heading: "Apparel selected for now",
              summary:
                "A merchandised listing experience that blends editorial content with live Commerce discovery.",
              heroMediaCode: "agora-home-hero-signature-style",
              heroSupportingMedia: [
                {
                  mediaCode: "agora-product-double-button-trench",
                  position: 20,
                },
                { mediaCode: "agora-product-soft-shoulder-bag", position: 30 },
              ],
              primaryAction: {
                label: "Shop new arrivals",
                collectionCode: "agoraWomen",
              },
              secondaryAction: {
                label: "Explore collections",
                path: "/collections",
              },
              resultLabel: "products",
              loadMoreLabel: "Load 10 more products",
              completeStatusLabel: "All matching products are visible",
              projectedProducts: {
                eyebrow: "Featured by Agora",
                heading: "Pieces to project this week",
                summary: "A business-curated carousel for campaign products.",
                ariaLabel: "Business projected products",
                direction: "forward",
                pageSize: 4,
                productCodes: ["agoraLinenWrapDress", "agoraLeatherTote"],
              },
              toolbar: {
                ariaLabel: "Product listing controls",
                filterLabel: "Refine",
                saleOnlyLabel: "Sale edits only",
                sortLabel: "Arrange:",
                sortAriaLabel: "Arrange products",
                layoutAriaLabel: "Listing density",
                activeFiltersAriaLabel: "Selected refinements",
                clearAllLabel: "Reset all",
                layoutOptions: [
                  { code: "list", label: "List view" },
                  { code: "grid-2", label: "Two products per row" },
                  { code: "grid-3", label: "Three products per row" },
                  { code: "grid-4", label: "Four products per row" },
                  { code: "grid-5", label: "Five products per row" },
                ],
                sortOptions: [
                  { code: "recommended", label: "Best selling" },
                  { code: "name-asc", label: "Name A-Z" },
                  { code: "price-asc", label: "Price low to high" },
                  { code: "price-desc", label: "Price high to low" },
                ],
              },
              filterDrawer: {
                ariaLabel: "Product refinements",
                title: "Refine products",
                closeLabel: "Close refinements",
                resetLabel: "Reset refinements",
                applyLabel: "Apply refinements",
                priceLabel: "Price",
                minPriceLabel: "Min",
                maxPriceLabel: "Max",
                minPricePlaceholder: "0",
                maxPricePlaceholder: "250",
                groups: [
                  { code: "categories", label: "Product Categories" },
                  { code: "price", label: "Price" },
                  { code: "sizes", label: "Size" },
                  { code: "colors", label: "Color" },
                  { code: "brands", label: "Brand" },
                  { code: "collections", label: "Collection" },
                  { code: "availability", label: "Availability" },
                ],
              },
            },
            4,
          ),
          cmsComponent(
            "agoraHomeCollectionGrid",
            "agora.collectionGrid",
            {
              eyebrow: "Explore Collections",
              heading: "Shop by Collection",
              actionLabel: "View All Collection",
              items: [
                {
                  collectionCode: "agoraNewArrivals",
                  label: "New in",
                  mediaCode: "agora-collection-new-in",
                },
                {
                  collectionCode: "agoraWomen",
                  label: "Women",
                  mediaCode: "agora-collection-promotion",
                },
                {
                  collectionCode: "agoraWomenTops",
                  label: "Clothing",
                  mediaCode: "agora-collection-clothing",
                },
                {
                  collectionCode: "agoraWomenAccessories",
                  label: "Bags & Accessories",
                  mediaCode: "agora-collection-bags",
                },
              ],
            },
            5,
          ),
          cmsComponent(
            "agoraTopPicksProductRail",
            "agora.productRail",
            {
              eyebrow: "Today's Top Picks",
              heading: "Fresh styles just in",
              pageSize: 4,
            },
            6,
          ),
          cmsComponent(
            "agoraEditorialPromoGrid",
            "agora.promoGrid",
            {
              items: [
                {
                  title: "Capsule Collection",
                  summary: "Up to 40% off selected seasonal outfits.",
                  mediaCode: "agora-promo-capsule",
                  action: {
                    label: "Shop Collection",
                    collectionCode: "agoraWomen",
                  },
                },
              ],
            },
            7,
          ),
          cmsComponent(
            "agoraSpecialOfferSplit",
            "agora.specialOfferSplit",
            {
              eyebrow: "Limited edit",
              heading: "Special Offer This Week Only",
              summary: "Reserved for special occasions",
              leftMediaCode: "agora-promo-texture-edit",
              rightMediaCode: "agora-collection-new-in",
              action: {
                label: "Explore Collection",
                collectionCode: "agoraWomenSale",
              },
            },
            8,
          ),
          cmsComponent(
            "agoraBestSellingProductRail",
            "agora.productRail",
            {
              eyebrow: "Best Selling",
              heading: "Browse our top trending",
              pageSize: 4,
            },
            8,
          ),
          cmsComponent(
            "agoraCustomerServicePromiseGrid",
            "agora.servicePromiseGrid",
            {
              items: [
                {
                  label: "Shipping",
                  text: "Track every order from checkout to delivery.",
                },
              ],
            },
            8,
          ),
          cmsComponent(
            "agoraCustomerTestimonials",
            "agora.testimonialGrid",
            {
              eyebrow: "Customer Say",
              heading: "People adore the edit",
              summary: "Verified reviews from Agora shoppers.",
              items: [
                {
                  name: "Sybil Sharp",
                  quote:
                    "Fantastic shop. Great selection, fair prices, friendly staff, and excellent product quality.",
                  product: "Contrasting sheepskin sweatshirt",
                  mediaCode: "agora-testimonial-sybil",
                  avatarMediaCode: "agora-avatar-sybil",
                },
              ],
            },
            9,
          ),
          cmsComponent(
            "agoraSocialGallery",
            "agora.mediaGallery",
            {
              eyebrow: "Shop Instagram",
              heading: "Elevate your wardrobe with fresh finds today",
              items: [
                {
                  mediaCode: "agora-gallery-1",
                  alt: "Agora social gallery one",
                },
              ],
            },
            10,
          ),
          cmsComponent(
            "agoraGlobalFooterExperience",
            "agora.footer",
            {
              summary:
                "Nodics Agora brings fashion commerce into the Nodics experience layer.",
              contactEmail: "nodics.framework@gmail.com",
              groups: [
                {
                  title: "Commerce",
                  links: ["New in", "Women", "Clothing", "Bags & Accessories"],
                },
              ],
              newsletter: {
                title: "Newsletter",
                text: "Sign up for curated releases.",
                placeholder: "Enter your email",
                buttonLabel: "Subscribe",
              },
              copyright: "© 2026 Nodics. All rights reserved.",
              brandLabel: "Nodics Agora",
              legalLinks: [{label:"Privacy",path:"/privacy"}, {label:"Terms",path:"#footer-terms",guidance:"Ask customer care."}, {label:"Orphan",path:"#footer-orphan"}, {label:"Cookies",path:"//external.invalid"}],
            },
            11,
          ),
        ],
      },
    },
  });
}

function isCmsPageRequest(input: RequestInfo | URL) {
  return String(input).includes("/nodics/cms/v0/delivery/pages/resolve");
}

const linenWrapDressApparel = Object.freeze({
  sizeSystemCode: "ALPHA",
  options: [
    {
      variantCode: "agoraLinenWrapDressIvoryS",
      colourCode: "ivory",
      colourFamily: "neutral",
      sizeCode: "S",
    },
    {
      variantCode: "agoraLinenWrapDressIvoryM",
      colourCode: "ivory",
      colourFamily: "neutral",
      sizeCode: "M",
    },
    {
      variantCode: "agoraLinenWrapDressIvoryL",
      colourCode: "ivory",
      colourFamily: "neutral",
      sizeCode: "L",
    },
    {
      variantCode: "agoraLinenWrapDressIvoryXL",
      colourCode: "ivory",
      colourFamily: "neutral",
      sizeCode: "XL",
    },
    {
      variantCode: "agoraLinenWrapDressBlackS",
      colourCode: "black",
      colourFamily: "black",
      sizeCode: "S",
    },
    {
      variantCode: "agoraLinenWrapDressBlackM",
      colourCode: "black",
      colourFamily: "black",
      sizeCode: "M",
    },
    {
      variantCode: "agoraLinenWrapDressBlackL",
      colourCode: "black",
      colourFamily: "black",
      sizeCode: "L",
    },
    {
      variantCode: "agoraLinenWrapDressBlackXL",
      colourCode: "black",
      colourFamily: "black",
      sizeCode: "XL",
    },
  ],
});

describe("Agora storefront journey", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    window.localStorage.clear();
    window.sessionStorage.clear();
    window.history.pushState({}, "", "/");
  });

  it.each([[390, "mobile"], [1280, "desktop"]] as const)(
    "renders repeated WCMS placements in order at %i pixels for %s",
    async (width, device) => {
      vi.stubGlobal("innerWidth", width);
      window.history.pushState({}, "", "/shop");
      const calls: string[] = [];
      vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        if (isCmsPageRequest(input)) return agoraCmsPageResponse();
        if (String(input).endsWith("/wcmsExperience/v0/delivery/resolve")) {
          const context = JSON.parse(String(init?.body));
          calls.push(context.device);
          return jsonResponse({ data: { site: context.site, pageType: context.pageType, slots: {
            hero: ["Summer", "Winter"].map(heading => ({
              placementCode: heading, componentCode: "reused", rendererKey: "agora.productListing",
              properties: { heading }, components: [{
                componentCode: "rail", rendererKey: "agora.productRail", slot: "featuredCarousel",
                properties: { heading: heading + " picks", productCodes: ["agoraLinenWrapDress"] },
              }],
            })),
          } } });
        }
        return jsonResponse({ data: { products: [{
          productCode: "agoraLinenWrapDress", name: "Linen Wrap Dress", summary: "Linen dress",
          brand: "Nodics Atelier", price: { currency: "USD", unitAmount: "129" },
          availability: { available: true, status: "IN_STOCK" },
          variantCodes: linenWrapDressApparel.options.map(option => option.variantCode),
          defaultVariantCode: "agoraLinenWrapDressIvoryS", apparel: linenWrapDressApparel,
        }] } });
      }));
      render(<StorefrontPage />);
      await screen.findByRole("heading", { name: "Winter picks" });
      expect(calls).toEqual([device]);
      expect(screen.getAllByRole("heading", { name: /^(Summer|Winter)/ }).map(item => item.textContent))
        .toEqual(["Summer", "Summer picks", "Winter", "Winter picks"]);
    },
  );

  it("routes from home to collection index and then into a search-backed collection listing", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const target = String(input);
      if (isCmsPageRequest(input)) return agoraCmsPageResponse();
      return jsonResponse({
        data: {
          products: [
            {
              productCode: "agoraLinenWrapDress",
              name: "Linen Wrap Dress",
              summary: "Linen dress",
              brand: "Nodics Atelier",
              price: { currency: "USD", unitAmount: "129" },
              availability: { available: true, status: "IN_STOCK" },
              variantCodes: linenWrapDressApparel.options.map(
                (option) => option.variantCode,
              ),
              defaultVariantCode: "agoraLinenWrapDressIvoryS",
              apparel: linenWrapDressApparel,
            },
          ],
        },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<StorefrontPage />);
    await waitFor(() =>
      expect(screen.getAllByText("Linen Wrap Dress").length).toBeGreaterThan(0),
    );
    await user.click(
      screen.getByRole("button", { name: "View All Collection" }),
    );

    expect(window.location.pathname).toBe("/collections");
    await screen.findByRole("region", { name: "Available collections" });
    expect(screen.getByText("Start with intent")).toBeTruthy();
    expect(
      screen.getByText("Every edit resolves into indexed Commerce products."),
    ).toBeTruthy();
    expect(
      fetchMock.mock.calls.some(
        ([target]) =>
          new URL(String(target)).searchParams.get("path") === "/collections",
      ),
    ).toBe(true);

    const collectionIndex = screen.getByRole("region", {
      name: "Available collections",
    });
    await user.click(
      within(collectionIndex).getByRole("button", { name: /New in/i }),
    );

    expect(window.location.pathname).toBe("/shop");
    expect(window.location.search).toContain("collection=agoraNewArrivals");
    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(([target]) => {
          const url = new URL(String(target));
          return (
            url.pathname.includes("/products/discovery") &&
            url.searchParams.get("collectionCode") === "agoraNewArrivals"
          );
        }),
      ).toBe(true);
    });
  });

  it("opens reference-style quick add and adds the selected apparel variant", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const target = String(input);
        if (isCmsPageRequest(input)) return agoraCmsPageResponse();
        if (target.includes("/products/agoraLinenWrapDress")) {
          return jsonResponse({
            data: {
              product: {
                productCode: "agoraLinenWrapDress",
                name: "Linen Wrap Dress",
                description: "Linen dress",
                variantCodes: linenWrapDressApparel.options.map(
                  (option) => option.variantCode,
                ),
                defaultVariantCode: "agoraLinenWrapDressIvoryS",
                price: { currency: "USD", unitAmount: "129" },
                availability: { available: true, status: "IN_STOCK" },
                apparel: linenWrapDressApparel,
              },
            },
          });
        }
        return jsonResponse({
          data: {
            products: [
              {
                productCode: "agoraLinenWrapDress",
                name: "Linen Wrap Dress",
                summary: "Linen dress",
                brand: "Nodics Atelier",
                price: { currency: "USD", unitAmount: "129" },
                availability: { available: true, status: "IN_STOCK" },
                variantCodes: linenWrapDressApparel.options.map(
                  (option) => option.variantCode,
                ),
                defaultVariantCode: "agoraLinenWrapDressIvoryS",
                apparel: linenWrapDressApparel,
              },
            ],
          },
        });
      }),
    );

    render(<StorefrontPage />);
    await waitFor(() =>
      expect(screen.getAllByText("Linen Wrap Dress").length).toBeGreaterThan(0),
    );
    await user.click(
      screen.getAllByRole("button", { name: /Quick Add Linen Wrap Dress/i })[0],
    );

    const quickAddDialog = await screen.findByRole("dialog", {
      name: /Quick add Linen Wrap Dress/i,
    });
    await user.click(
      within(quickAddDialog).getByRole("button", { name: "Select Black" }),
    );
    await user.click(within(quickAddDialog).getByRole("button", { name: "M" }));
    await user.click(
      within(quickAddDialog).getByRole("button", { name: "Increase quantity" }),
    );
    await user.click(
      within(quickAddDialog).getByRole("button", {
        name: /Add to cart - USD 129/i,
      }),
    );
    await user.click(screen.getByRole("button", { name: /Cart \(2\)/ }));

    expect(screen.getByText("black · M")).toBeTruthy();
    expect(screen.getByText("Quantity: 2")).toBeTruthy();
  });

  it("shows published preference values as text and keeps configured destinations actionable", async () => {
    const user = userEvent.setup();
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
      if (!isCmsPageRequest(input)) return jsonResponse({ data: { products: [] } });
      const payload = await (await agoraCmsPageResponse()).json();
      const header = payload.result.page.components.find((item: { renderer: string }) => item.renderer === "agora.header");
      header.properties.preferences.push(
        { label: "English only" },
        { label: "Browse available edits", path: "/collections" },
      );
      return jsonResponse(payload);
    }));
    render(<StorefrontPage />);
    const preferences = within(await screen.findByLabelText("Storefront preferences"));
    for (const label of ["English", "USD", "English only"]) {
      expect(preferences.getByText(label).tagName).toBe("SPAN");
      expect(preferences.queryByRole("button", { name: label })).toBeNull();
    }
    await user.click(preferences.getByRole("button", { name: "Browse available edits" }));
    expect(window.location.pathname).toBe("/collections");
  });

  it("renders product interaction labels from the published header component", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        if (isCmsPageRequest(input)) {
          const response = await agoraCmsPageResponse();
          const payload = await response.json();
          const header = payload.result.page.components.find(
            (item: { renderer: string }) => item.renderer === "agora.header",
          );
          header.properties.storefrontLabels.quickAdd = "Choose options";
          header.properties.storefrontLabels.addToCart = "Add selected style";
          header.properties.storefrontLabels.buyNow = "Buy selected style";
          return jsonResponse(payload);
        }
        return jsonResponse({
          data: {
            products: [
              {
                productCode: "agoraLinenWrapDress",
                name: "Linen Wrap Dress",
                summary: "Linen dress",
                brand: "Nodics Atelier",
                price: { currency: "USD", unitAmount: "129" },
                availability: { available: true, status: "IN_STOCK" },
                variantCodes: linenWrapDressApparel.options.map(
                  (option) => option.variantCode,
                ),
                defaultVariantCode: "agoraLinenWrapDressIvoryS",
                apparel: linenWrapDressApparel,
              },
            ],
          },
        });
      }),
    );

    render(<StorefrontPage />);
    await waitFor(() =>
      expect(screen.getAllByText("Linen Wrap Dress").length).toBeGreaterThan(0),
    );
    await user.click(
      screen.getAllByRole("button", {
        name: /Choose options Linen Wrap Dress/i,
      })[0],
    );

    const quickAddDialog = await screen.findByRole("dialog", {
      name: /Choose options Linen Wrap Dress/i,
    });
    expect(
      within(quickAddDialog).getByRole("button", {
        name: /Add selected style - USD 129/i,
      }),
    ).toBeTruthy();
    expect(
      within(quickAddDialog).getByRole("button", {
        name: "Buy selected style",
      }),
    ).toBeTruthy();
  });

  it("opens a coupon product directly from a business-authored mega-menu tile", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const target = String(input);
        if (isCmsPageRequest(input)) {
          const response = await agoraCmsPageResponse();
          const payload = await response.json();
          const header = payload.result.page.components.find(
            (item: { renderer: string }) => item.renderer === "agora.header",
          );
          header.properties.megaMenus = [
            {
              code: "digital-coupons",
              label: "Digital Coupons",
              collectionCode: "agoraDigitalCoupons",
              eyebrow: "Coupon marketplace",
              summary: "Buy future-use coupon codes.",
              groups: [
                {
                  title: "Buy coupon codes",
                  links: [
                    {
                      label: "Style Pass 5%",
                      productCode: "agoraStylePass5Coupon",
                      summary: "Future-use discount code",
                      badge: "5%",
                    },
                  ],
                },
              ],
              featureTiles: [
                {
                  title: "Coupon spotlight",
                  summary: "Buy a future-use code",
                  mediaCode: "agora-owned-product-coupon-style-pass",
                  action: {
                    label: "View coupon",
                    productCode: "agoraStylePass5Coupon",
                  },
                  badge: "Digital",
                },
              ],
            },
          ];
          return jsonResponse(payload);
        }
        if (target.includes("/products/agoraStylePass5Coupon")) {
          return jsonResponse({
            data: {
              product: {
                productCode: "agoraStylePass5Coupon",
                name: "Agora Style Pass 5 Percent Coupon",
                description: "Buy one future-use 5 percent discount code.",
                slug: "agora-style-pass-5-percent-coupon",
                variantCodes: ["agoraStylePass5CouponDigital"],
                defaultVariantCode: "agoraStylePass5CouponDigital",
                price: { currency: "USD", unitAmount: "5" },
                availability: { available: true, status: "IN_STOCK" },
              },
            },
          });
        }
        return jsonResponse({ data: { products: [] } });
      }),
    );

    render(<StorefrontPage />);
    const menuTrigger = await screen.findByRole("button", {
      name: /Digital Coupons/i,
    });
    await user.hover(menuTrigger);
    await user.click(menuTrigger);
    expect(
      screen.getByRole("region", { name: "Digital Coupons menu" }),
    ).toBeTruthy();
    await user.keyboard("{Escape}");
    expect(
      screen.queryByRole("region", { name: "Digital Coupons menu" }),
    ).toBeNull();
    await user.keyboard("{Enter}");
    expect(
      screen.getByRole("region", { name: "Digital Coupons menu" }),
    ).toBeTruthy();
    await user.click(
      await screen.findByRole("button", { name: /Coupon spotlight/i }),
    );

    expect(
      await screen.findByRole("heading", {
        name: "Agora Style Pass 5 Percent Coupon",
      }),
    ).toBeTruthy();
    expect(window.location.pathname).toBe(
      "/products/agora-style-pass-5-percent-coupon",
    );
  });

  it.each(["open", "leave"])("handles a pending Product deep link when shoppers %s the page", async (action) => {
    const user = userEvent.setup();
    let release!: () => void;
    const pendingDetail = new Promise<void>((resolve) => { release = resolve; });
    const requested = vi.fn();
    window.history.pushState(
      {},
      "",
      "/products/agora-style-pass-5-percent-coupon",
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const target = String(input);
        if (isCmsPageRequest(input)) return agoraCmsPageResponse();
        if (target.includes("/products/agoraStylePass5Coupon")) {
          requested();
          await pendingDetail;
          return jsonResponse({
            data: {
              product: {
                productCode: "agoraStylePass5Coupon",
                name: "Agora Style Pass 5 Percent Coupon",
                description: "Buy one future-use 5 percent discount code.",
                slug: "agora-style-pass-5-percent-coupon",
                variantCodes: ["agoraStylePass5CouponDigital"],
                defaultVariantCode: "agoraStylePass5CouponDigital",
                price: { currency: "USD", unitAmount: "5" },
                availability: { available: true, status: "IN_STOCK" },
              },
            },
          });
        }
        if (
          target.includes("/products/discovery") &&
          new URL(target).searchParams.get("q")
        ) {
          return jsonResponse({
            data: {
              products: [
                {
                  productCode: "agoraStylePass5Coupon",
                  name: "Agora Style Pass 5 Percent Coupon",
                  slug: "agora-style-pass-5-percent-coupon",
                },
              ],
            },
          });
        }
        return jsonResponse({ data: { products: [] } });
      }),
    );

    render(<StorefrontPage />);
    await waitFor(() => expect(requested).toHaveBeenCalled());
    if (action === "leave") {
      await user.click(screen.getByRole("button", { name: "Cart (0)" }));
      await act(async () => { release(); });
      expect(window.location.pathname).toBe("/cart");
      expect(screen.getByRole("heading", { name: "Shopping cart" })).toBeTruthy();
      expect(screen.queryByRole("heading", { name: "Agora Style Pass 5 Percent Coupon" })).toBeNull();
      return;
    }
    await act(async () => { release(); });
    expect(
      await screen.findByRole("heading", {
        name: "Agora Style Pass 5 Percent Coupon",
      }),
    ).toBeTruthy();
  });

  it.each([false, true])("retires a closed signed basket without overwriting another tab's successor (%s)", async (successor) => {
    const user = userEvent.setup();
    const cartKey = "nodics.cart.default.agoraApparelStore";
    const ownerKey = "nodics.backendCart.default.agoraApparelStore.alex";
    const cartCode = "reviewed-cart";
    const product = { productCode: "linenWrap", variantCode: "linenS", name: "Linen Wrap Dress", quantity: 1 };
    const nextCart = JSON.stringify([{ productCode: "successorItem", quantity: 3 }]);
    saveAgoraCustomerSession({
      accessToken: "signed-shopper", mode: "authenticated", customerId: "alex", email: "alex@example.com",
    });
    window.localStorage.setItem(cartKey, JSON.stringify([product]));
    window.localStorage.setItem(ownerKey, cartCode);
    window.history.pushState({}, "", "/cart");
    const edits: string[] = [];
    let returnClosed!: () => void;
    const pausedReply = new Promise<void>(resolve => { returnClosed = resolve; });
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, options?: RequestInit) => {
      const url = new URL(String(input));
      if (isCmsPageRequest(input)) return agoraCmsPageResponse();
      if (url.pathname.endsWith("/carts/" + cartCode)) return jsonResponse({ data: {
        cart: { code: cartCode, status: "ACTIVE", currency: "USD", revision: 1 },
        entries: [{ ...product, code: "reviewed-line" }],
      } });
      if (options?.method === "DELETE" || options?.method === "PATCH") {
        edits.push(options.method + " " + url.pathname);
        await pausedReply;
        return new Response(JSON.stringify({ code: "ERR_CART_CLOSED" }), { status: 409 });
      }
      return jsonResponse({ data: { products: [], items: [], entries: [] } });
    }));
    render(<StorefrontPage />);
    const remove = await screen.findByRole("button", { name: "Remove" });
    await act(async () => { await Promise.resolve(); });
    if (successor) {
      window.localStorage.setItem(ownerKey, "successor-cart");
      window.localStorage.setItem(cartKey, nextCart);
    } else {
      window.localStorage.removeItem(ownerKey);
    }
    const quantity = screen.getByRole("spinbutton", { name: "Quantity for Linen Wrap Dress" });
    fireEvent.change(quantity, { target: { value: "2" } });
    await waitFor(() => expect(edits).toHaveLength(1));
    await user.click(remove);
    await act(async () => { returnClosed(); });
    expect(await screen.findByText("This cart has closed. Open your order history to check its status.")).toBeTruthy();
    expect(screen.getByText("Your cart is empty.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Refresh account cart" })).toBeNull();
    expect(edits).toEqual(["PATCH /nodics/cart/v0/carts/reviewed-cart/entries/reviewed-line"]);
    expect(window.localStorage.getItem(ownerKey)).toBe(successor ? "successor-cart" : null);
    expect(window.localStorage.getItem(cartKey)).toBe(successor ? nextCart : "[]");
  });

  it("requires an owner-visible order before displaying return or refund actions", async () => {
    const user = userEvent.setup();
    saveAgoraCustomerSession({
      accessToken: "signed-in-customer-token", mode: "authenticated", customerId: "alex", email: "alex@example.com",
    });
    const calls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
      const path = String(input);
      calls.push(path);
      if (isCmsPageRequest(input)) return agoraCmsPageResponse();
      if (path.endsWith("/nodics/order/v0/orders")) return jsonResponse({ data: [] });
      return jsonResponse({ data: { products: [], items: [] } });
    }));
    window.history.pushState({}, "", "/orders");
    render(<StorefrontPage />);
    await user.click(await screen.findByRole("button", { name: "Refresh orders" }));
    expect(await screen.findByText("No orders yet.")).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Lifecycle request details" })).toBeNull();
    expect(screen.queryByRole("button", { name: /^(Preview|Submit) RETURN$/ })).toBeNull();
    expect(calls.filter(path => path.includes("/lifecycle"))).toHaveLength(0);
  });

  it("lists purchased coupon entitlements and reveals a customer-owned coupon code", async () => {
    const user = userEvent.setup();
    saveAgoraCustomerSession({
        accessToken: "signed-in-customer-token",
        mode: "authenticated",
        customerId: "alex@example.com",
        email: "alex@example.com",
      });
    window.history.pushState({}, "", "/coupons");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const target = String(input);
        if (isCmsPageRequest(input)) return agoraCmsPageResponse();
        if (
          target.includes(
            "/nodics/digitalCore/v0/entitlements/entitlement-1/reveal",
          )
        ) {
          return jsonResponse({
            data: {
              entitlementCode: "entitlement-1",
              couponCode: "agoraStylePass5Batch001-0001",
              status: "REVEALED",
              token: "AGORA5-0001",
            },
          });
        }
        if (target.endsWith("/nodics/digitalCore/v0/entitlements")) {
          return jsonResponse({
            data: {
              entitlements: [
                {
                  code: "entitlement-1",
                  productCode: "agoraStylePass5Coupon",
                  orderCode: "order-1",
                  status: "ACTIVE",
                  claimStatus: "UNCLAIMED",
                  digitalDeliveryType: "COUPON_CODE",
                  providerCode: "agoraStylePass5Batch001-0001",
                },
              ],
            },
          });
        }
        return jsonResponse({ data: { products: [] } });
      }),
    );

    render(<StorefrontPage />);
    expect(
      await screen.findByRole("heading", { name: "My Coupon Codes" }),
    ).toBeTruthy();
    expect(
      await screen.findByText(/Purchased from order order-1/),
    ).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Reveal code" }));
    expect(await screen.findByText("AGORA5-0001")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Use at checkout" }));
    expect(
      await screen.findByText("Coupon code added to checkout."),
    ).toBeTruthy();
  });

  it("uses only authored local legal links and collects no email without a preference destination", async () => {
    vi.stubGlobal("fetch",vi.fn((input: RequestInfo|URL)=>Promise.resolve(isCmsPageRequest(input)?agoraCmsPageResponse():jsonResponse({data:{products:[]}}))));
    render(<StorefrontPage />);
    expect((await screen.findByRole("link",{name:"Privacy"})).getAttribute("href")).toBe("/privacy");
    expect(screen.queryByRole("link",{name:"Cookies"})).toBeNull();
    expect(screen.queryByRole("link",{name:"Orphan"})).toBeNull();
    expect(screen.getByRole("link",{name:"Terms"}).getAttribute("href")).toBe("#footer-terms");
    expect(document.getElementById("footer-terms")?.textContent).toContain("Ask customer care.");
    expect(screen.queryByLabelText("Newsletter email")).toBeNull();
    expect(screen.queryByText("Subscribe")).toBeNull();
  });

  it("renders Home to PLP to PDP to authenticated checkout against backend API contracts", async () => {
    const user = userEvent.setup();
    let placedOrder = "";
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const target = String(input);
        if (isCmsPageRequest(input)) return agoraCmsPageResponse();
        if (target.includes("/customer/authenticate")) {
          return new Response(
            JSON.stringify({
              data: {
                authToken: "signed-in-customer-token",
                loginId: "alex@example.com",
                email: "alex@example.com",
              },
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        if (target.includes("/products/agoraLinenWrapDress")) {
          return new Response(
            JSON.stringify({
              data: {
                product: {
                  productCode: "agoraLinenWrapDress",
                  name: "Linen Wrap Dress",
                  description: "Linen dress",
                  gallery: [
                    "https://cdn.example.test/agora-linen-wrap-dress.jpg",
                  ],
                  variantCodes: linenWrapDressApparel.options.map(
                    (option) => option.variantCode,
                  ),
                  defaultVariantCode: "agoraLinenWrapDressIvoryS",
                  price: { currency: "USD", unitAmount: "129" },
                  availability: { available: true, status: "IN_STOCK" },
                  apparel: linenWrapDressApparel,
                  relatedProductCodes: ["agoraLeatherTote"],
                },
              },
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        if (target.includes("/nodics/backoffice/v0/bootstrap/public")) {
          return new Response(
            JSON.stringify({
              data: {
                contractVersion: 1,
                clientContractVersion: 1,
                endpoints: { engagement: "http://localhost:4330/nodics/engagement" },
              },
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        if (
          target.includes(
            "/public/review-aggregates/PRODUCT/agoraLinenWrapDress",
          )
        ) {
          return new Response(
            JSON.stringify({
              data: {
                targetType: "PRODUCT",
                targetCode: "agoraLinenWrapDress",
                count: 2,
                average: 4.5,
                verifiedCount: 1,
              },
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        if (target.includes("/public/reviews")) {
          return new Response(
            JSON.stringify({
              data: {
                items: [
                  {
                    reviewCode: "review-1",
                    targetCode: "agoraLinenWrapDress",
                    overallRating: 5,
                    title: "Beautiful fabric",
                    body: "Soft linen and easy fit.",
                    authenticity: { verified: true },
                  },
                ],
                total: 1,
              },
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        if (target.endsWith("/shipping/methods?storeCode=agoraApparelStore")) return shippingMethodsResponse();
      if (target.endsWith("/checkouts/carts/agora-cart-1/payment-methods"))
          return checkoutPaymentMethodsResponse();
        if (target.includes("/checkouts/place")) {
          placedOrder = JSON.parse(String(init?.body)).orderCode;
          expect(placedOrder).toMatch(/^storefront-order-/);
          return new Response(
            JSON.stringify({
              data: {
                code: placedOrder,
                orderCode: placedOrder,
                cartCode: "agora-cart-1",
                status: "PLACED",
                evidence: {
                  completed: [
                    "CALCULATED",
                    "RESERVED",
                    "AUTHORIZED",
                    "ORDERED",
                    "RELEASED",
                  ],
                },
              },
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        if (
          target.includes("/nodics/cart/v0/carts") &&
          target.includes("/calculations")
        ) {
          return new Response(
            JSON.stringify({
              data: {
                cart: {
                  code: "agora-cart-1",
                  currency: "USD",
                  status: "CALCULATED",
                  revision: 1,
                },
                entries: [
                  {
                    code: "entry-1",
                    productCode: "agoraLinenWrapDress",
                    variantCode: "agoraLinenWrapDressIvoryM",
                    sku: "agoraLinenWrapDressIvoryM",
                    quantity: "1",
                    status: "ACTIVE",
                  },
                ],
                cartRevision: 1,
                revision: 0,
                subtotal: "129.00",
                discountAmount: "0",
                taxAmount: "6.45",
                totalAmount: "135.45",
                currency: "USD",
              },
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        if (target.includes("/nodics/cart/v0/carts")) {
          return new Response(
            JSON.stringify({
              data: {
                cart: {
                  code: "agora-cart-1",
                  currency: "USD",
                  status: "ACTIVE",
                  revision: 1,
                },
                entries: [
                  {
                    code: "entry-1",
                    productCode: "agoraLinenWrapDress",
                    variantCode: "agoraLinenWrapDressIvoryM",
                    sku: "agoraLinenWrapDressIvoryM",
                    quantity: "1",
                    status: "ACTIVE",
                  },
                ],
              },
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        if (target.endsWith("/nodics/order/v0/orders")) {
          return new Response(
            JSON.stringify({
              data: [
                {
                  code: placedOrder,
                  cartCode: "agora-cart-1",
                  status: "PLACED",
                  currency: "USD",
                  totalAmount: "135.45",
                },
              ],
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        if (
          target.includes(`/orders/${placedOrder}`) &&
          !target.includes("/lifecycle")
        ) {
          return new Response(
            JSON.stringify({
              data: {
                order: {
                  code: placedOrder,
                  cartCode: "agora-cart-1",
                  status: "PLACED",
                  totalAmount: "135.45",
                  shippingMethod: "STANDARD",
                },
                entries: [
                  {
                    code: "entry-1",
                    productCode: "agoraLinenWrapDress",
                    quantity: "1",
                    status: "ACTIVE",
                  },
                ],
                lifecycle: [
                  {
                    code: `${placedOrder}:earlier-return`, orderCode: placedOrder,
                    requestType: "RETURN", status: "REJECTED",
                  },
                  {
                    code: `${placedOrder}:return`,
                    orderCode: placedOrder,
                    requestType: "RETURN",
                    status: "SUBMITTED",
                    rmaCode: `RMA-${placedOrder}-1`,
                    refundPreview: {
                      status: "REQUIRES_BACKOFFICE_CALCULATION",
                      reconciliationRequired: true,
                    },
                    automationPlan: [
                      {
                        step: "return-logistics",
                        owner: "fulfillment",
                        trigger: "DROP_OFF",
                        customerVisibleState: "Return method selected",
                      },
                      {
                        step: "refund-reconciliation",
                        owner: "payment",
                        trigger: "ORIGINAL_PAYMENT",
                        customerVisibleState: "Refund review in progress",
                      },
                    ],
                    evidence: {
                      returnTrackingStatus: "IN_TRANSIT",
                      disposition: "PENDING",
                    },
                  },
                  {
                    code: `${placedOrder}:exchange`,
                    orderCode: placedOrder,
                    requestType: "EXCHANGE",
                    status: "SUBMITTED",
                    rmaCode: `RMA-${placedOrder}-2`,
                    replacementSelectionRequired: true,
                    automationPlan: [
                      {
                        step: "replacement-reservation",
                        owner: "inventory",
                        trigger: "REPLACEMENT_SELECTION_REQUIRED",
                        customerVisibleState: "Replacement selection received",
                      },
                      {
                        step: "exchange-shipment",
                        owner: "fulfillment",
                        trigger: "replacement stock reserved",
                        customerVisibleState:
                          "Replacement shipment preparation",
                      },
                    ],
                  },
                ],
              },
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        if (target.includes(`/orders/${placedOrder}/lifecycle`)) {
          return new Response(
            JSON.stringify({
              data: {
                code: `${placedOrder}:cancellation`,
                orderCode: placedOrder,
                requestType: "CANCELLATION",
                status: "SUBMITTED",
                automationPlan: [
                  {
                    step: "reservation-release",
                    owner: "inventory",
                    trigger: "before fulfillment release",
                    customerVisibleState: "Cancellation requested",
                  },
                ],
              },
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        return new Response(
          JSON.stringify({
            data: {
              products: [
                {
                  productCode: "agoraLinenWrapDress",
                  name: "Linen Wrap Dress",
                  summary: "Linen dress",
                  brand: "Nodics Atelier",
                  price: { currency: "USD", unitAmount: "129" },
                  availability: { available: true, status: "IN_STOCK" },
                  variantCodes: linenWrapDressApparel.options.map(
                    (option) => option.variantCode,
                  ),
                  defaultVariantCode: "agoraLinenWrapDressIvoryS",
                  apparel: linenWrapDressApparel,
                },
                {
                  productCode: "agoraLeatherTote",
                  name: "Leather Tote",
                  summary: "Structured everyday tote",
                  brand: "Agora Studio",
                  price: { currency: "USD", unitAmount: "159" },
                  availability: { available: true, status: "IN_STOCK" },
                },
              ],
              facets: {
                brands: [
                  { code: "Nodics Atelier", count: 1 },
                  { code: "Agora Studio", count: 1 },
                ],
                collections: [
                  { code: "agoraWomen", count: 1 },
                  { code: "agoraWomenAccessories", count: 1 },
                ],
              },
              total: 20,
            },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }),
    );

    render(<StorefrontPage />);
    await waitFor(() =>
      expect(
        screen.getAllByRole("heading", { name: /Fresh styles just in/i })
          .length,
      ).toBeGreaterThan(0),
    );
    expect(screen.getByText(/Find Your Signature Style/i)).toBeTruthy();
    expect(screen.getByText(/Mix & Match Layers/i)).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: /Shop by Collection/i }),
    ).toBeTruthy();
    expect(screen.getByText(/Today's Top Picks/i)).toBeTruthy();
    expect(screen.getByText(/Best Selling/i)).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: /Special Offer This Week Only/i }),
    ).toBeTruthy();
    expect(screen.getByText(/Customer Say/i)).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: /People adore the edit/i }),
    ).toBeTruthy();
    expect(screen.getByText(/Shop Instagram/i)).toBeTruthy();
    await waitFor(() =>
      expect(screen.getAllByText("Linen Wrap Dress").length).toBeGreaterThan(0),
    );
    const storefrontNavigation = within(
      screen.getByRole("navigation", { name: "Storefront navigation" }),
    );
    const domainCategoryButton = storefrontNavigation.queryByRole("button", {
      name: "Bags & Accessories",
    });
    expect(domainCategoryButton).toBeTruthy();
    await user.click(domainCategoryButton as HTMLElement);
    await waitFor(() =>
      expect(
        screen.getByRole("heading", {
          name: /^Apparel selected for now$/u,
        }),
      ).toBeTruthy(),
    );
    expect(screen.getByText(/Shop the edit/i)).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: /Pieces to project this week/i }),
    ).toBeTruthy();
    expect(
      screen.getAllByLabelText("Business projected products").length,
    ).toBeGreaterThan(0);
    await user.click(screen.getByRole("button", { name: "Refine" }));
    expect(
      screen.getByRole("dialog", { name: "Product refinements" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: "Refine products" }),
    ).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Agora Studio" }));
    await user.click(screen.getByRole("button", { name: "Apply refinements" }));
    expect(screen.getAllByText("Leather Tote").length).toBeGreaterThan(0);
    expect(screen.getByLabelText("Search facets")).toBeTruthy();
    await user.selectOptions(
      screen.getByLabelText("Arrange products"),
      "price-desc",
    );
    expect(
      screen.getAllByText(/Showing \d+-\d+ of 20 products/u).length,
    ).toBeGreaterThan(0);
    await user.click(screen.getByRole("button", { name: "2" }));
    expect(
      screen.getByRole("button", { name: "2" }).getAttribute("aria-current"),
    ).toBe("page");
    await user.click(screen.getAllByRole("button", { name: /Quick view/i })[0]);
    expect(
      screen.getAllByRole("heading", { name: "Leather Tote" }).length,
    ).toBeGreaterThan(1);
    await user.click(screen.getByRole("button", { name: "Close" }));
    await user.click(screen.getByRole("button", { name: "Reset all" }));
    await waitFor(() =>
      expect(screen.getAllByText("Linen Wrap Dress").length).toBeGreaterThan(0),
    );
    const productListingGrid = within(
      screen.getByRole("region", { name: "Product listing" }),
    );
    await user.click(
      productListingGrid.getByRole("button", {
        name: "View details for Linen Wrap Dress",
      }),
    );
    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: "Linen Wrap Dress" }),
      ).toBeTruthy(),
    );
    expect(screen.getByText("Shipping & returns")).toBeTruthy();
    expect(
      await screen.findByText(/Average rating 4.5 from 2 review/),
    ).toBeTruthy();
    expect(screen.getByText("Beautiful fabric")).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: "Related pieces" }),
    ).toBeTruthy();
    expect(
      screen.getByText(/Explore products selected to complement your choice/),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Ivory" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Black" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "M" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "M" }));
    await user.click(screen.getAllByRole("button", { name: "Add to cart" })[0]);
    await user.click(screen.getByRole("button", { name: "Account" }));
    await user.clear(screen.getByLabelText("Customer email"));
    await user.type(
      screen.getByLabelText("Customer email"),
      "alex@example.com",
    );
    await user.type(
      screen.getByLabelText("Customer password"),
      "customerPassword",
    );
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() =>
      expect(
        screen
          .getAllByRole("status")
          .some((status) =>
            status.textContent?.includes("Signed in as alex@example.com"),
          ),
      ).toBe(true),
    );
    await user.click(screen.getByRole("button", { name: /Cart \(1\)/ }));
    expect(screen.getByRole("heading", { name: "Shopping cart" })).toBeTruthy();
    expect(screen.getByText("Quantity: 1")).toBeTruthy();
    expect(
      (
        screen.getByLabelText(
          "Quantity for Linen Wrap Dress",
        ) as HTMLInputElement
      ).value,
    ).toBe("1");
    expect(screen.getByText(/Subtotal: USD 129.00/)).toBeTruthy();
    expect(
      screen.getByText(/Eligible offers will be applied at checkout/),
    ).toBeTruthy();
    expect(screen.getByText(/Offers could not be checked/)).toBeTruthy();
    await user.click(
      screen.getByRole("button", { name: "Proceed to checkout" }),
    );
    expect(
      screen.getByRole("heading", { name: "Customer, shipping and payment" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: "Customer details" }),
    ).toBeTruthy();
    await user.clear(screen.getByLabelText("Email"));
    await user.type(screen.getByLabelText("Email"), "alex@example.com");
    await enterTestCustomer(user);
    await user.click(
      screen.getByRole("button", { name: "Continue to shipping" }),
    );
    await enterTestShipping(user);
    expect(
      screen.getByRole("heading", { name: "Shipping information" }),
    ).toBeTruthy();
    expect((screen.getByRole("button", { name: /Express · USD 12.00.*Unavailable at checkout/i }) as HTMLButtonElement).disabled).toBe(true);
    await user.click(screen.getByRole("button", { name: /Standard · USD 0.00/i }));
    await user.click(
      screen.getByRole("button", { name: "Continue to payment" }),
    );
    await user.type(await screen.findByLabelText("Name on card"), "Test Customer");
    expect(screen.getByRole("button", { name: "Cash on Delivery" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Wallet" })).toBeNull();
    expect(screen.getByRole("heading", { name: "Payment" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Review order" }));
    expect(
      screen.getByRole("heading", { name: "Review and place order" }),
    ).toBeTruthy();
    await waitFor(() => expect(screen.getByText(/Tax: USD 6.45/)).toBeTruthy());
    expect(screen.getByText(/Total: USD 135.45/)).toBeTruthy();
    expect(screen.queryByText(/you agree to pay the order total on delivery/)).toBeNull();
    await user.click(screen.getByRole("button", { name: "Place order" }));
    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: "Payment confirmed" }),
      ).toBeTruthy(),
    );
    await user.click(
      screen.getByRole("button", { name: "Continue to order confirmation" }),
    );
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: /Thank you/i })).toBeTruthy(),
    );
    expect(screen.getByText(new RegExp(`Order ${placedOrder}`))).toBeTruthy();
    expect(screen.getByText(/Status: PLACED/)).toBeTruthy();
    expect(
      screen.getByText(/Shipping: STANDARD/),
    ).toBeTruthy();
    expect(screen.getByText(/Payment: Card ending 4242/)).toBeTruthy();
    expect(screen.getByText(/Total: USD 135.45/)).toBeTruthy();
    expect(
      screen.queryByRole("list", { name: "Completed checkout steps" }),
    ).toBeNull();
    await user.click(screen.getByRole("button", { name: "View order" }));
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "My Orders" })).toBeTruthy(),
    );
    expect(
      screen.getByRole("button", {
        name: new RegExp(`${placedOrder} · PLACED · USD 135.45`),
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: new RegExp(`Order ${placedOrder}`) }),
    ).toBeTruthy();
    expect(screen.getByText(/Cart: agora-cart-1/)).toBeTruthy();
    expect(screen.getByText(/Lifecycle records: 3/)).toBeTruthy();
    expect(
      screen.getByText(
        /payment · refund-reconciliation · Refund review in progress/,
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(
        new RegExp(`RETURN · SUBMITTED · RMA RMA-${placedOrder}-1 · refund REQUIRES_BACKOFFICE_CALCULATION`),
      ),
    ).toBeTruthy();
    expect(screen.getByText(/Tracking IN_TRANSIT/)).toBeTruthy();
    expect(
      screen.getByText(
        /Delayed refund or reconciliation may require operator review/,
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(
        new RegExp(`EXCHANGE · SUBMITTED · RMA RMA-${placedOrder}-2 · replacement selection required`),
      ),
    ).toBeTruthy();
    expect(screen.getAllByRole("list", { name: "RETURN timeline" })).toHaveLength(2);
    expect(
      screen.getByRole("list", { name: "EXCHANGE timeline" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("list", { name: "RETURN automation plan" }),
    ).toBeTruthy();
    expect(
      screen.getByText(
        /fulfillment · return-logistics · Return method selected/,
      ),
    ).toBeTruthy();
    expect(
      screen.getByRole("list", { name: "EXCHANGE automation plan" }),
    ).toBeTruthy();
    expect(
      screen.getByText(
        /inventory · replacement-reservation · Replacement selection received/,
      ),
    ).toBeTruthy();
    expect(screen.getAllByText("Submitted").length).toBeGreaterThan(0);
    expect(screen.getByText("Replacement selection")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "EXCHANGE" }));
    expect(screen.getByLabelText("Replacement product code")).toBeTruthy();
    expect(screen.getByLabelText("Preferred resolution")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Preview EXCHANGE" }));
    await waitFor(() =>
      expect(
        screen.getByRole("complementary", {
          name: "Lifecycle eligibility preview",
        }),
      ).toBeTruthy(),
    );
    expect(screen.getByText(/Eligible:/)).toBeTruthy();
    expect(
      screen.getByRole("list", { name: "Lifecycle automation plan" }),
    ).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "CANCELLATION" }));
    await user.click(
      screen.getByRole("button", { name: "Submit CANCELLATION" }),
    );
    await waitFor(() =>
      expect(screen.getByText(/CANCELLATION SUBMITTED/)).toBeTruthy(),
    );
    await user.click(screen.getByRole("button", { name: "EXCHANGE" }));
    await user.click(screen.getByRole("button", { name: "Submit EXCHANGE" }));
    await waitFor(() =>
      expect(screen.getByText(/EXCHANGE SUBMITTED/)).toBeTruthy(),
    );
    await user.click(screen.getByRole("button", { name: "APPEAL" }));
    const appealPreview = screen.getByRole("button", { name: "Preview APPEAL" }) as HTMLButtonElement;
    const appealSubmit = screen.getByRole("button", { name: "Submit APPEAL" }) as HTMLButtonElement;
    expect(appealPreview.disabled).toBe(true);
    expect(appealSubmit.disabled).toBe(true);
    await user.selectOptions(screen.getByLabelText("Request to review"), `${placedOrder}:return`);
    await user.click(appealPreview);
    await waitFor(() => expect(vi.mocked(fetch).mock.calls.some(([url, init]) =>
      String(url).endsWith("/lifecycle/preview") && JSON.stringify(JSON.parse(String(init?.body))) ===
        JSON.stringify({ requestType: "APPEAL", policyVersion: "1", evidence: { appealReferenceCode: `${placedOrder}:return` } }),
    )).toBe(true));
    expect(appealSubmit.disabled).toBe(true);
    expect(screen.queryByRole("option", { name: "RETURN_REJECTED" })).toBeNull();
    await user.selectOptions(screen.getByLabelText("Request to review"), `${placedOrder}:earlier-return`);
    await user.selectOptions(screen.getByLabelText("Lifecycle reason code"), "RETURN_REJECTED");
    await user.type(screen.getByLabelText("Appeal reason"), "Please review the rejection notice.");
    await user.click(appealSubmit);
    await waitFor(() =>
      expect(screen.getByText(/APPEAL SUBMITTED/)).toBeTruthy(),
    );
  }, 15_000);

  it("requires a signed-in Cart before loading payment methods", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).endsWith("/shipping/methods?storeCode=agoraApparelStore")) return shippingMethodsResponse();
      if (isCmsPageRequest(input)) return agoraCmsPageResponse();
      return jsonResponse({
        data: {
          products: [
            {
              productCode: "agoraLinenWrapDress",
              name: "Linen Wrap Dress",
              summary: "Linen dress",
              brand: "Nodics Atelier",
              price: { currency: "USD", unitAmount: "129" },
              availability: { available: true, status: "IN_STOCK" },
            },
          ],
        },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<StorefrontPage />);

    await waitFor(() =>
      expect(screen.getAllByText("Linen Wrap Dress").length).toBeGreaterThan(0),
    );
    await user.click(screen.getAllByRole("button", { name: "Add to cart" })[0]);
    await user.click(screen.getByRole("button", { name: /Cart \(1\)/ }));
    await user.click(
      screen.getByRole("button", { name: "Proceed to checkout" }),
    );
    await user.clear(screen.getByLabelText("Email"));
    await user.type(screen.getByLabelText("Email"), "alex@example.com");
    await enterTestCustomer(user);
    await user.click(
      screen.getByRole("button", { name: "Continue to shipping" }),
    );
    await enterTestShipping(user);
    await user.click(
      screen.getByRole("button", { name: "Continue to payment" }),
    );
    expect(screen.getByText("Sign in and sync your cart to see payment methods.")).toBeTruthy();
    expect(screen.queryByLabelText("Name on card")).toBeNull();
    expect((screen.getByRole("button", { name: "Review order" }) as HTMLButtonElement).disabled).toBe(true);
    expect(
      fetchMock.mock.calls.some(([target]) =>
        /\/payment-methods$|\/checkouts\/place/.test(String(target)),
      ),
    ).toBe(false);
  });

  it("authenticates customer and syncs local cart to Commerce after sign-in", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, options?: RequestInit) => {
        const target = String(input);
        if (isCmsPageRequest(input)) return agoraCmsPageResponse();
        if (target.includes("/customer/authenticate")) {
          return jsonResponse({
            data: {
              authToken: "signed-in-customer-token",
              loginId: "alex@example.com",
              email: "alex@example.com",
            },
          });
        }
        if (target.endsWith("/nodics/cart/v0/carts")) {
          return jsonResponse({
            data: {
              cart: {
                code: "agora-cart-live-1",
                currency: "USD",
                status: "ACTIVE",
                revision: 1,
              },
              entries: [],
            },
          });
        }
        if (
          target.includes("/nodics/cart/v0/carts/agora-cart-live-1/entries")
        ) {
          return jsonResponse({
            data: {
              cart: {
                code: "agora-cart-live-1",
                currency: "USD",
                status: "ACTIVE",
                revision: 2,
              },
              entries: [
                {
                  code: "entry-1",
                  productCode: "agoraLinenWrapDress",
                  sku: "sku-1",
                  quantity: "1",
                  status: "ACTIVE",
                },
              ],
            },
          });
        }
        if (target.includes("/nodics/shoppingList/v0/lists/WISHLIST")) {
          return jsonResponse({
            data: {
              list: {
                code: "wishlist-live-1",
                listType: "WISHLIST",
                ownerId: "alex@example.com",
                status: "ACTIVE",
              },
              entries: [
                {
                  code: "wishlist-entry-1",
                  productCode: "agoraLinenWrapDress",
                  status: "ACTIVE",
                },
              ],
            },
          });
        }
        if (target.includes("/nodics/shoppingList/v0/lists/COMPARE")) {
          return jsonResponse({
            data: {
              list: {
                code: "compare-live-1",
                listType: "COMPARE",
                ownerId: "alex@example.com",
                status: "ACTIVE",
              },
              entries: [],
            },
          });
        }
        return jsonResponse({
          data: {
            products: [
              {
                productCode: "agoraLinenWrapDress",
                name: "Linen Wrap Dress",
                summary: "Linen dress",
                brand: "Nodics Atelier",
                variantCodes: linenWrapDressApparel.options.map(
                  (option) => option.variantCode,
                ),
                defaultVariantCode: "agoraLinenWrapDressIvoryS",
                apparel: linenWrapDressApparel,
                price: { currency: "USD", unitAmount: "129" },
                availability: { available: true, status: "IN_STOCK" },
              },
            ],
          },
        });
      },
    );
    vi.stubGlobal("fetch", fetchMock);

    render(<StorefrontPage />);

    await waitFor(() =>
      expect(screen.getAllByText("Linen Wrap Dress").length).toBeGreaterThan(0),
    );
    await user.click(screen.getAllByRole("button", { name: "Add to cart" })[0]);
    await user.click(screen.getByRole("button", { name: "Account" }));
    await user.clear(screen.getByLabelText("Customer email"));
    await user.type(
      screen.getByLabelText("Customer email"),
      "alex@example.com",
    );
    await user.type(
      screen.getByLabelText("Customer password"),
      "customerPassword",
    );
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() =>
      expect(
        screen
          .getAllByRole("status")
          .some((status) =>
            status.textContent?.includes("Signed in as alex@example.com"),
          ),
      ).toBe(true),
    );
    await user.click(screen.getByRole("button", { name: /Cart \(1\)/ }));
    expect(screen.getByText(/Cart saved to your account/)).toBeTruthy();
    expect(screen.getByText(/Your saved items are up to date/)).toBeTruthy();

    const calls = fetchMock.mock.calls.map(([target, options]) => ({
      target: String(target),
      options: options ?? {},
    }));
    expect(
      calls.some(
        (call) =>
          call.target ===
          "http://localhost:4300/nodics/profile/v0/customer/authenticate",
      ),
    ).toBe(true);
    expect(
      calls.some(
        (call) =>
          call.target.includes("/nodics/cart/v0/carts") &&
          !call.target.includes("/entries"),
      ),
    ).toBe(true);
    expect(
      calls.some((call) =>
        call.target.includes("/nodics/shoppingList/v0/lists/WISHLIST"),
      ),
    ).toBe(true);
    expect(
      calls.some((call) =>
        call.target.includes("/nodics/shoppingList/v0/lists/COMPARE"),
      ),
    ).toBe(true);
    const addEntryCall = calls.find((call) =>
      call.target.includes("/nodics/cart/v0/carts/agora-cart-live-1/entries"),
    );
    expect(addEntryCall?.options.headers).toMatchObject({
      authorization: "Bearer signed-in-customer-token",
    });
    expect(JSON.parse(String(addEntryCall?.options.body))).toMatchObject({
      productCode: "agoraLinenWrapDress",
      variantCode: "agoraLinenWrapDressIvoryS",
      quantity: "1",
    });
  });

  it("supports local wishlist and compare selections until a customer signs in", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        if (isCmsPageRequest(input)) return agoraCmsPageResponse();
        return jsonResponse({
          data: {
            products: [
              {
                productCode: "agoraLinenWrapDress",
                name: "Linen Wrap Dress",
                summary: "Linen dress",
                brand: "Nodics Atelier",
                price: { currency: "USD", unitAmount: "129" },
                availability: { available: true, status: "IN_STOCK" },
              },
              {
                productCode: "agoraLeatherTote",
                name: "Leather Tote",
                summary: "Structured everyday tote",
                brand: "Agora Studio",
                price: { currency: "USD", unitAmount: "159" },
                availability: { available: true, status: "IN_STOCK" },
              },
            ],
          },
        });
      }),
    );

    render(<StorefrontPage />);

    await waitFor(() =>
      expect(screen.getAllByText("Linen Wrap Dress").length).toBeGreaterThan(0),
    );
    await user.click(screen.getAllByRole("button", { name: "Wishlist" })[0]);
    await user.click(screen.getAllByRole("button", { name: "Compare" })[1]);

    expect(
      screen
        .getAllByRole("status")
        .some((status) =>
          status.textContent?.includes("added to local compare"),
        ),
    ).toBe(true);
    expect(screen.getByRole("heading", { name: "Wishlist" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Compare" })).toBeTruthy();
    expect(screen.getAllByText("Linen Wrap Dress").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Leather Tote").length).toBeGreaterThan(0);
    expect(
      screen.getAllByRole("button", { name: "Wishlisted" }).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByRole("button", { name: "Comparing" }).length,
    ).toBeGreaterThan(0);
  });

  it("blocks checkout placement until shipping and payment requirements are valid", async () => {
    const user = userEvent.setup();
    const placements: unknown[] = [];
    let codOrder = "";
    let offerAvailable = true;
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const target = String(input);
      if (target.endsWith("/checkouts/place")) {
        const submitted = JSON.parse(String(init?.body));
        placements.push(submitted);
        codOrder = submitted.orderCode;
        return jsonResponse({ data: { orderCode: codOrder, status: "PLACED" } });
      }
      if (target.endsWith("/orders/" + codOrder))
        return jsonResponse({ data: { order: { code: codOrder, cartCode: "agora-cart-1", status: "PLACED" }, entries: [] } });
      if (target.endsWith("/customer/authenticate"))
        return jsonResponse({ data: { authToken: "buyer-token", loginId: "alex@example.com", email: "alex@example.com" } });
      if (target.endsWith("/shipping/methods?storeCode=agoraApparelStore")) return shippingMethodsResponse();
      if (target.endsWith("/checkouts/carts/agora-cart-1/payment-methods"))
        return checkoutPaymentMethodsResponse(false);
      if (target.endsWith("/calculations")) {
        if (!offerAvailable) return new Response(JSON.stringify({
          code: "ERR_PROMOTION_POLICY_NOT_ACTIVE", message: "private-owner-diagnostic",
        }), { status: 409, headers: { "content-type": "application/json" } });
        return jsonResponse({ data: { cart: { code: "agora-cart-1", status: "CALCULATED", revision: 1 },
          entries: [{ code: "linen", productCode: "agoraLinenWrapDress", quantity: "1", status: "ACTIVE" }], cartRevision: 1, currency: "USD", totalAmount: "129.00" } });
      }
      if (target.includes("/nodics/cart/v0/carts"))
        return jsonResponse({
          data: {
            cart: { code: "agora-cart-1", status: "ACTIVE", revision: 1 },
            entries: [],
          },
        });
      if (isCmsPageRequest(input)) return agoraCmsPageResponse();
      return jsonResponse({
        data: {
          products: [
            {
              productCode: "agoraLinenWrapDress",
              name: "Linen Wrap Dress",
              summary: "Linen dress",
              brand: "Nodics Atelier",
              price: { currency: "USD", unitAmount: "129" },
              availability: { available: true, status: "IN_STOCK" },
            },
          ],
        },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<StorefrontPage />);

    await waitFor(() =>
      expect(screen.getAllByText("Linen Wrap Dress").length).toBeGreaterThan(0),
    );
    await user.click(screen.getAllByRole("button", { name: "Add to cart" })[0]);
    await user.click(screen.getByRole("button", { name: "Account" }));
    await user.clear(screen.getByLabelText("Customer email"));
    await user.type(screen.getByLabelText("Customer email"), "alex@example.com");
    await user.type(screen.getByLabelText("Customer password"), "customerPassword");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() =>
      expect(screen.getAllByRole("status").some((status) =>
        status.textContent?.includes("Signed in as alex@example.com"),
      )).toBe(true),
    );
    await user.click(screen.getByRole("button", { name: /Cart (?:\(1\))?/ }));
    await user.click(
      screen.getByRole("button", { name: "Proceed to checkout" }),
    );
    await enterTestCustomer(user);
    await user.click(
      screen.getByRole("button", { name: "Continue to shipping" }),
    );
    await enterTestShipping(user);
    await user.clear(screen.getByLabelText("Address line 1"));
    await user.click(
      screen.getByRole("button", { name: "Continue to payment" }),
    );
    await user.click(await screen.findByRole("button", { name: "Cash on Delivery" }));
    expect(screen.queryByRole("button", { name: "Card" })).toBeNull();
    expect(screen.queryByLabelText("Name on card")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Review order" }));
    await user.click(screen.getByRole("button", { name: "Place order" }));

    expect(screen.getByRole("alert").textContent).toContain(
      "Add shipping address line 1 before checkout.",
    );
    expect(
      screen.getByRole("heading", { name: "Shipping information" }),
    ).toBeTruthy();
    expect(
      fetchMock.mock.calls.some(([target]) =>
        String(target).includes("/checkouts/place"),
      ),
    ).toBe(false);
    await user.type(screen.getByLabelText("Address line 1"), "Local test fixture");
    await user.click(screen.getByRole("button", { name: "Continue to payment" }));
    offerAvailable = false;
    await user.click(screen.getByRole("button", { name: "Review order" }));
    expect(await screen.findByText(/This store’s offers aren’t ready/)).toBeTruthy();
    expect(screen.getByText("Total: Awaiting confirmation")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Place order" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByText("private-owner-diagnostic")).toBeNull();
    expect(placements).toHaveLength(0);
    offerAvailable = true;
    await user.click(screen.getByRole("button", { name: "Check total again" }));
    await waitFor(() => expect(screen.queryByText(/This store’s offers aren’t ready/)).toBeNull());
    const confirm = screen.getByRole("button", {
      name: "Place order",
      description: "By placing this order, you agree to pay the order total on delivery.",
    });
    expect(placements).toHaveLength(0);
    await user.click(confirm);
    await waitFor(() => expect(placements).toHaveLength(1));
    expect(placements[0]).toMatchObject({ paymentMethod: "CASH_ON_DELIVERY", acceptTerms: true });
    expect(await screen.findByRole("heading", { name: "Order placed" })).toBeTruthy();
    expect(screen.getByText("Payment is due on delivery.")).toBeTruthy();
    expect(screen.queryByText("Payment confirmed")).toBeNull();
  });

  it.each(["http", "network"])(
    "explains a %s service outage without claiming a content update",
    async (failure) => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async (input: RequestInfo | URL) => {
          if (isCmsPageRequest(input)) {
            if (failure === "network") throw new TypeError("Failed to fetch");
            return new Response("{}", { status: 503 });
          }
          return jsonResponse({ data: { products: [] } });
        }),
      );
      render(<StorefrontPage />);
      expect(
        await screen.findByRole("heading", {
          name: "The storefront is temporarily unavailable.",
        }),
      ).toBeTruthy();
      expect(screen.getByText(/cannot reach the service/i)).toBeTruthy();
      expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
      expect(screen.queryByText(/complete a content update/i)).toBeNull();
      expect(
        screen.queryByRole("navigation", { name: "Storefront navigation" }),
      ).toBeNull();
    },
  );

  it("shows an unpublished state instead of a local storefront when Online CMS has no page", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        if (isCmsPageRequest(input))
          return new Response(
            JSON.stringify({
              message:
                "CMS publication pointer was not found: content was not found",
            }),
            { status: 404, headers: { "content-type": "application/json" } },
          );
        return jsonResponse({ data: { products: [] } });
      }),
    );

    render(<StorefrontPage />);

    await waitFor(() =>
      expect(
        screen.getByRole("heading", {
          name: "We are getting the storefront ready.",
        }),
      ).toBeTruthy(),
    );
    expect(
      screen.queryByRole("link", { name: "Open Axis publishing" }),
    ).toBeNull();
    expect(
      screen.queryByRole("navigation", { name: "Storefront navigation" }),
    ).toBeNull();
    expect(
      screen.queryByRole("heading", { name: /Fresh styles just in/i }),
    ).toBeNull();
  });
});

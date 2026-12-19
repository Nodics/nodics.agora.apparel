import { describe, expect, it } from "vitest";
import { listingLocationSearch, readCataloguePath, readListingLocation } from "./listingLocation";

describe("listing route persistence", () => {
  it("round-trips applied filters, sorting and page without losing the route category", () => {
    const filters = {
      ...readListingLocation("").filters,
      colors: ["ivory", "navy"],
      sizes: ["M"],
      priceMax: "120.50",
      saleOnly: true,
    };
    const search = listingLocationSearch(
      "?category=dresses&q=old",
      "linen",
      filters,
      "price-asc",
      3,
    );
    expect(new URLSearchParams(search).get("category")).toBe("dresses");
    expect(new URLSearchParams(search).get("q")).toBe("linen");
    expect(readListingLocation(search)).toEqual({
      filters,
      sortCode: "price-asc",
      page: 3,
    });
    const cleared = listingLocationSearch(
      search,
      "",
      readListingLocation("").filters,
      "recommended",
      1,
    );
    expect(cleared).toBe("?category=dresses");
  });
  it("uses safe defaults for malformed paging, sorting and amounts", () => {
    const result = readListingLocation(
      "?page=-2&sort=unknown&filter.priceMax=Infinity&filter.priceMin=-1",
    );
    expect(result.page).toBe(1);
    expect(result.sortCode).toBe("recommended");
    expect(result.filters.priceMin).toBe("");
    expect(result.filters.priceMax).toBe("");
  });
});

describe("authored catalogue links", () => {
  it.each(["brand", "category", "collection"])("retains the %s target and decodes once", (target) => {
    expect(readCataloguePath(`/shop/${target}/Spring%20Edit`)).toEqual({ target, code: "Spring Edit" });
  });
  it("keeps a product slug distinct from a listing", () => {
    expect(readCataloguePath("/products/linen-wrap")).toEqual({ target: "product", code: "linen-wrap" });
  });
  it.each(["/products/%ZZ", "/shop/category/%E0%A4", "/shop/brand/%20",
    "/shop/collection/a%2Fb", "/shop/category/a/b", "/products/%00", "/products/%2E%2E",
    "/shop/brand/a%5Cb", "/shop/unrecognized/a"])("ignores an invalid link %s", (path) => {
    expect(readCataloguePath(path)).toBeUndefined();
  });
});

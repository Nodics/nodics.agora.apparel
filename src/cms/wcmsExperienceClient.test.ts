import { describe, expect, it, vi } from 'vitest';

import { parseWcmsExperienceResolveResult, resolveWcmsExperience, wcmsExperienceToCmsPage } from './wcmsExperienceClient';

import { runtimeConfig } from '../runtime/config';
import { agoraHomeContent, listingPlacements } from './agoraHomeContent';

function jsonResponse(body: unknown, init?: ResponseInit) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json' },
    ...init,
  });
}

describe('wcmsExperienceClient', () => {
  it('calls public delivery without preview mode and preserves storefront context', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(jsonResponse({
      result: {
        site: 'agoraApparelSite',
        pageType: 'PRODUCT_LISTING',
        slots: {
          hero: [
            {
              placementCode: 'hero-placement',
              componentCode: 'listing-experience',
              rendererKey: 'agora.productListing',
              contractVersion: 1,
              properties: { heading: 'Fresh styles just in' },
              media: [],
            },
          ],
        },
      },
    }));

    const result = await resolveWcmsExperience({
      baseUrl: 'http://localhost:4314',
      enterpriseCode: 'default',
      site: 'agoraApparelSite',
      pageType: 'PRODUCT_LISTING',
      targetType: 'COLLECTION',
      targetCode: 'agoraNewArrivals',
      locale: 'en',
      channel: 'web',
      device: 'desktop',
      timeoutMs: 1000,
    }, fetchMock);

    const [target, options] = fetchMock.mock.calls[0] ?? [];
    expect(String(target)).toBe('http://localhost:4314/nodics/wcmsExperience/v0/delivery/resolve');
    expect(options?.headers).toMatchObject({
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'x-enterprise-code': 'default',
    });
    expect(JSON.parse(String(options?.body))).toEqual({
      site: 'agoraApparelSite',
      pageType: 'PRODUCT_LISTING',
      targetType: 'COLLECTION',
      targetCode: 'agoraNewArrivals',
      locale: 'en',
      channel: 'web',
      device: 'desktop',
    });
    expect(result.slots.hero?.[0]?.properties.heading).toBe('Fresh styles just in');
  });

  it('keeps the listing heading and its separate featured carousel', () => {
    const result = parseWcmsExperienceResolveResult({
      site: 'agoraApparelSite',
      pageType: 'PRODUCT_LISTING',
      slots: {
        hero: [
          {
            placementCode: 'hero-placement',
            componentCode: 'listing-experience',
            rendererKey: 'agora.productListing',
            contractVersion: 1,
            properties: { heading: 'Apparel selected for now' },
            media: [],
          },
        ],
        featuredCarousel: [
          {
            placementCode: 'featured-placement',
            componentCode: 'listing-featured-products',
            rendererKey: 'agora.productListing.featuredCarousel',
            contractVersion: 1,
            properties: {
              heading: 'Pieces to project this week',
              productCodes: ['agoraDoubleButtonTrench', 'agoraRamiePocketShirt'],
              pageSize: 8,
            },
            media: [],
          },
        ],
      },
    });

    const page = wcmsExperienceToCmsPage(result, {
      siteCode: 'agoraApparelSite',
      locale: 'en',
      channel: 'web',
    }, '/shop');

    expect(page.page.components).toHaveLength(2);
    expect(agoraHomeContent(page, runtimeConfig).productListing?.heading).toBe('Apparel selected for now');
    expect(listingPlacements(page, runtimeConfig)).toMatchObject([{ rail: {
      heading: 'Pieces to project this week',
      productCodes: ['agoraDoubleButtonTrench', 'agoraRamiePocketShirt'],
      pageSize: 8,
    } }]);
  });

  it('keeps ordered placements and nested rails with repeated renderers independent', () => {
    const rail = (heading: string) => ({
      componentCode: 'same', rendererKey: 'agora.productRail', slot: 'offers', properties: { heading },
      media: [{ code: heading }],
    });
    const result = parseWcmsExperienceResolveResult({
      site: runtimeConfig.siteCode, pageType: 'PRODUCT_LISTING', slots: {
        hero: ['First', 'Second'].map(heading => ({
          placementCode: heading, componentCode: 'shared', rendererKey: 'agora.productListing',
          properties: { heading }, components: [rail(heading + ' A'), rail(heading + ' B')],
        })),
      },
    });
    const page = wcmsExperienceToCmsPage(result, runtimeConfig, '/shop');
    expect(agoraHomeContent(page, runtimeConfig).productListing?.heading).toBe('First');
    const sections = listingPlacements(page, runtimeConfig);
    expect(sections.map(item => item.banner?.heading ?? item.rail?.heading)).toEqual([
      'First A', 'First B', 'Second', 'Second A', 'Second B',
    ]);
    expect(new Set(sections.map(item => item.key)).size).toBe(5);
    expect(page.page.components[1]?.components[0]?.media?.[0]?.mediaCode).toBe('Second A');
  });

  it('refuses malformed or unbounded graphs and unsupported renderers', () => {
    const item = { placementCode: 'p', componentCode: 'c', rendererKey: 'unknown' };
    const parse = (roots: unknown[]) => parseWcmsExperienceResolveResult({
      site: runtimeConfig.siteCode, pageType: 'PRODUCT_LISTING', slots: { hero: roots },
    });
    expect(() => parse([{ ...item, components: {} }])).toThrow();
    expect(() => parse(Array(201).fill(item))).toThrow();
    expect(() => parse([{ ...item, components: [{}] }])).toThrow();
    expect(() => wcmsExperienceToCmsPage(parse([item]), runtimeConfig, '/shop')).toThrow(/renderer/);
    expect(() => wcmsExperienceToCmsPage({ ...parse([]), site: 'another' }, runtimeConfig, '/shop')).toThrow(/destination/);
  });
});

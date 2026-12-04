# Nodics Agora Apparel

`nodics.agora.apparel` is the customer-facing apparel Commerce storefront. It is
a concrete domain app under the Nodics experience layer, not the shared Commerce
UI package and not a backend module.

## Ownership

- Owns apparel storefront presentation, responsive UX, browser state, and tests.
- Owns the renderer contract required by this reusable storefront template.
- Consumes apparel content, product, price, inventory, media, and publishing
  data from Kickoff/Online backend APIs.
- Must not own Commerce, WCMS, Discovery, Profile, Payment, Fulfillment, Media,
  Process, persistence, tenant policy, or business rules.

## Runtime journey

```text
Home -> collection/search -> product detail -> cart -> checkout ->
payment result -> order confirmation/history -> lifecycle request surfaces
```

Page sections, components, media and product data must be content/API driven.
Local fallback data is allowed only for safe development and tests.

The storefront header displays the language and currency supplied by the published CMS header. A preference with a configured destination opens that destination. The original Sample labels display English and USD.

## Review API endpoint

On product detail, Agora reads the Engagement API URL from BackOffice’s public
bootstrap at the configured Profile base URL. The reviews use the module path
and address advertised by the selected runtime. Deployments can set `VITE_STOREFRONT_ENGAGEMENT_BASE_URL` to an HTTP(S) origin or a full Engagement module URL.

## Verification

```bash
npm run verify
```

Start and verify this frontend from its own repository. Kickoff owns backend
runtime topology and data qualification; backend acceptance does not start or
test the storefront.

Release CI checks out the frontend and the matching `development` or `master`
branch of `Nodics/nodics.kickoff` into separate directories. The renderer mapping
test reads that checkout through `NODICS_KICKOFF_ROOT`; reference backend records
remain owned by Kickoff. The existing workflow also supports manual dispatch.

Backend outages display a service-unavailable message with a retry action; an
unpublished CMS page retains its separate maintenance state. These UI contracts
are tested locally in `test/agoraJourneyContract.test.tsx`. See
[application-owned Docker startup](docker/README.md).

## Documentation ownership

Keep frontend setup, renderer and test guidance in this README or the existing
Docker/test READMEs; do not create a separate frontend `docs/` tree.
Detailed domain and customer business guides remain backend-owned. See
[the Agora guide](../../nodics.ai/nodics.docs/data/docs-v001/records/documentation/nodicsDocumentationRelease004ComponentData.js#L22)
and [the apparel reference backend](../../nodics.kickoff/modules/agora.apparel/README.md).

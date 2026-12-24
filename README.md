# Nodics Agora Apparel

`nodics.agora.apparel` is the customer-facing apparel Commerce storefront. It is
a concrete domain app under the Nodics experience layer, not the shared Commerce
UI package and not a backend module.

## Ownership

- Owns apparel storefront presentation, responsive UX, browser state, and tests.
- Owns the renderer contract required by this reusable storefront template.
- Consumes apparel content, product, price, inventory, media, and publishing
  data from the selected deployment’s Online APIs.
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

Start and verify this frontend from its own repository. The selected customer
project supplies backend topology and Sample choices. Backend owners qualify
those inputs separately.

Ordinary verification uses local renderer inputs. To check an explicitly
selected backend revision, check it out separately and run
`NODICS_KICKOFF_ROOT=/absolute/path/to/reference npm run test:reference`.
Record both revisions with the result. Missing reference data fails this check.
The storefront build and release jobs need only this repository.

Backend outages display a service-unavailable message with a retry action. An
unpublished CMS page retains its separate maintenance state. These UI contracts
are tested locally in `test/agoraJourneyContract.test.tsx`. See
[application-owned Docker startup](docker/README.md).

## Documentation ownership

Keep frontend setup, renderer and test guidance in this README or the existing
Docker/test READMEs; do not create a separate frontend `docs/` tree.
Detailed domain and customer business guides remain backend-owned. See
[the Agora guide](../../nodics.ai/nodics.docs/data/docs-v001/records/documentation/nodicsDocumentationRelease004ComponentData.js#L22)
and [the apparel reference backend](../../nodics.kickoff/modules/agora.apparel/README.md).

### Product feedback and contact destinations

Only authenticated customers read their own reviews for a product, Store and locale. A write uses the trusted Engagement destination with no redirects. Check the original history if an acknowledgement is uncertain. Public ratings remain separate. The footer accepts a published local link for a newsletter preference destination and labelled legal paths. Without a destination it collects no email and promises no subscription. Consent, suppression and campaign offers belong to their respective services.

### Published listing and collection content

The WCMS Experience resolver supplies targeting and ordered slots. The first matching page heading owns the listing controls. Additional headings and product rails retain their placement order, including child rails. A featured carousel uses the existing product rail renderer. Product availability and prices still come from Commerce. A missing or unsupported renderer, an invalid tree, another site or an unavailable Experience response leaves the page on its existing published content. Changing the selected target hides the previous target immediately.

### Storefront links and shopper identity

The Online listing template supports brand, category and collection targets under
`/shop` and individual slugs under `/products`. A malformed path returns the
visitor to browsing. Use the existing target and slot declarations for a distinct
edit. Do not copy a template for each code.

Anonymous browsing and a local basket require no account. Sign in through
Profile for owner-backed purchases, Orders or coupons. A build cannot supply
a shopper token or identity. A previous unscoped browser session requires a new
sign-in. Changing the selling context also requires a fresh sign-in. The server
checks the actual signed scope. Browser storage never creates guest authority.

## Customer registration

For local HTTPS, launch Vite with the same `NODICS_HTTPS_KEY_FILE` and
`NODICS_HTTPS_CERT_FILE` as the receiving runtimes. Keep the private files on
the server. Point the existing `VITE_STOREFRONT_PROFILE_BASE_URL` at Platform’s
trusted HTTPS listener. The standard Kickoff example uses
`https://localhost:4301` and the Apparel site at `https://localhost:3300`.
Use the corresponding deployed endpoints for other projects.

In Axis, an authorized Profile administrator can inspect the application under
Customer access and select its site for browser signup. The Apparel reference
module is `agora.apparel`. The storefront shows Create an account only after
Profile confirms availability for that browser. Registration sends name, email
and password to Profile. Sign in separately after success. If the response
is lost, try signing in before another registration. Anonymous baskets stay
local. Registration does not create a guest checkout session.

## Editing a shopper name

CustomerAccountName uses profileClient over HTTPS from the signed account drawer. Profile owns the name and version. A failed save requires a fresh read. Keep the editor local to the current session and scope. Customize the presentation in the customer component without storing identity details or sending a customer selector. Run the customer component tests and typecheck after changes.

Saved addresses use the private Profile account endpoint. The customer chooses one to fill checkout, then reviews shipping again. Add and edit require atomic Profile linkage. Remove unlinks a saved address and preserves order history. The drawer never persists the address book in browser storage. Run the customer component tests and typecheck after changing this flow.

### Recovering a browser session

On HTTPS with a secure Profile endpoint, open the account panel and choose **Resume my session**. Profile checks the customer cookie, rotates it and returns the signed account. The app keeps the access token in memory and stores only a digest for recognizing that session in its original selling context. Losing the session or changing the Store requires sign-in. Use the normal account sign-in for purchases. This operation cannot reset a password or turn a guest basket into a shopper identity.

Sign-out always clears local access. Only Profile's explicit logout receipt
confirms server revocation. Keep that distinction when customizing account
messages. The Checkout client matches the submitted Order and basket before
clearing a purchase. A payment journal key is not an Order reference. Follow
the original Order when confirmation is uncertain. Cash on delivery confirms
placement with payment still due. See the Profile, Commerce and payment result
tests before changing the checkout presentation.

## Buying as a guest and recovering an account

Use **Shop as a guest** for one basket of physical products at this Store. Consent to the limited shopper record and keep the private purchase code. Reopen the same purchase with that code. Keep it out of URLs, logs and browser storage. Use an ordinary signed account for digital purchases.

A signed shopper may request a recovery code where Profile qualifies the operation. Enter the current password, consent and choose an expiry. Keep the one-time code privately for use after review. With no active session use the approved code, login and new password, then sign in again. A lost or consumed code cannot be displayed again.

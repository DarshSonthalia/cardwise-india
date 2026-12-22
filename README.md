# Cardwise India

Compare estimated card rewards for a purchase and explore whether a different wallet would improve annual returns. The first visit loads a labeled sample. Choose **Use my cards** to start a personal wallet.

## Deploy on Vercel

Import the repository at [Vercel New Project](https://vercel.com/new). Use **Other** as the framework, the repository root and the checked-in vercel.json. No environment variables, build command, database or API key are needed. Vercel serves public/ and invokes the functions in api/v1/. After deployment open /api/v1/status to check the snapshot date and fallback flag.

## Local development

Use Node.js 22. Run `npm start` and visit http://127.0.0.1:8787. Run `npm test` for offline feed and route tests. No package installation required.

## Try the sample

With ₹2,500 and intact caps, the included data estimates ₹125 for SBI on general online shopping, ₹400 in Infinia point value on eligible SmartBuy flights and ₹250 for Swiggy HDFC on eligible Swiggy purchases. These use the sample ₹1 Infinia point valuation. Try changing it in My wallet. Record a reward only after making the actual purchase. Reset cap usage manually when each statement period changes.

## Data and privacy

The app adapts [CardAdvisor India Credit Card Facts](https://cardadvisor.in/data) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The bundled snapshot is dated 19 December 2026. Imported rates are mapped to categories and selected merchants. Issuer-specific rules, debit data and eligibility checks are separately maintained. The API reads public data on demand and caches it in memory for up to six hours per warm instance, with an additional CDN cache. Cold starts can refresh earlier. If refresh fails, it retains the last validated data available to that instance or the bundled snapshot. A browser may have a newer copy. Credit estimates pause after 14 days without a fresh snapshot. The local debit entry expires after 30 days. This is not a persistent ingestion service.

- GET /api/v1/cards returns the source dataset.
- GET /api/v1/cards/hdfc-infinia returns one source record.
- GET /api/v1/status reports that instance's refresh status.

Wallet, usage and budgets stay in browser storage for the current origin. Eligibility answers are kept in page memory. No card numbers or banking credentials are required. Card designs are illustrative. Manrope and DM Serif Display license files are in public/fonts.

## Limits

Estimates depend on merchant codes, exclusions, actual redemption values, availability and issuer rules. Matching cap amounts on generic cards are conservatively grouped. HSBC Live+ is withheld pending reconciliation. The monthly model assigns each category to one card, repeats the budget for 12 months, assumes full repayment and compares adding or replacing one card. Eligibility checks are partial. Confirm terms directly with issuers.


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


## Personalize the picker

Open My wallet → Edit card. Enter qualifying spend only for periods you want to track. For membership years supply the last eligible date. Calendar months and quarters follow Indian time. For thresholds, enter the other spend already earmarked for that card before reset, excluding today's purchase. Zero means no other spend. A blank forecast, missing progress or expired period disables the associated bonus. Reconcile after refunds or changes to your plans.

For example, with ₹3,85,000 spent on Amex Platinum Travel, ₹0 other planned and a ₹20,000 eligible online purchase, the default ₹0.50 point valuation gives ₹200 direct value and ₹5,000 conditional value. Enter ₹20,000 of other planned spending and the incremental bonus drops to zero. Switch on **Compare direct rewards only** to ignore conditional bonuses and waivers.

Record updates tracked periods on ordinary retail purchases, stores the last 30 records on this device, and updates supported caps. Undo is available immediately. Other planned spending stays fixed. The app does not connect to accounts or verify progress. Check manual balances at statement reset and after migrating Diners cap counters.

Local rule references checked 22 December 2026

- [Amex Platinum Travel](https://www.americanexpress.com/in/credit-cards/platinum-travel-credit-card/) uses the 10,000 points at ₹4 lakh and a user-valued Taj voucher at ₹7 lakh per membership year.
- [HDFC Diners Black Metal](https://www.hdfc.bank.in/credit-cards/diners-club-black-metal-edition-credit-card) uses ₹150 earn blocks and 10,000 bonus points at ₹4 lakh per calendar quarter.
- [Axis Magnus](https://www.axis.bank.in/cards/credit-card/axis-bank-magnus-credit-card) uses 12 or 35 points per ₹200. Enter month-to-date qualifying spend and assigned limit for the higher tier. Purchases spanning tier boundaries use whole blocks in each band.

The annual model starts with fresh periods. It uses the monthly budget in category order, one card per category, and estimates Magnus acceleration when the limit is provided. It does not predict future purchases or model all eligibility, transfer, tax, posting and cap interactions. Remove benefits already modeled from manual perk values. The picker estimates renewal fee savings including 18% tax assuming renewal. Issuer rule changes require review beyond the external catalog refresh.

### Card-wide spend progress

Open a wallet card and expand **Spend progress**. Use **Add a spend milestone** for any missing monthly, quarterly or membership-year goal. Enter the additional value earned at each threshold only once. A blank forecast keeps the bonus out of transaction rankings. Enter zero if no other spend is planned. Use eligible retail purchases only. The app cannot see merchant codes, account-specific exclusions or actual statement activity.

The bundled catalog has 190 cards with a prefilled spending rule (including fee waivers) and 93 with manual setup only. A milestone flag alone supplies no payout. Point and mile values can be adjusted on 236 cards. Cash rates do not scale. For vouchers and lounge visits, the default personal value is zero.

[Amex Platinum Charge renewal terms](https://www.americanexpress.com/content/dam/amex/in/benefits/Renewal_Benefit_Page_India.pdf) require eligible spending and paid renewal. To test, set membership-year spend to ₹19,80,000, a future reset date, other planned spending to ₹0, paid renewal enabled and voucher value to ₹35,000. A ₹20,000 eligible online purchase should show ₹125 direct and ₹35,000 conditional at ₹0.25 per point. Set other planned spending to ₹20,000 and only the direct value remains.

The lounge endpoint uses a reduced [CardAdvisor lounge dataset](https://cardadvisor.in/data) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). It checks for updates on request and falls back to the bundled snapshot. Only unambiguous supported spending windows and single thresholds are used. Issuer-specific bonus schedules in public/benefits.js are maintained separately and link to the source terms.

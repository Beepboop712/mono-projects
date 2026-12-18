# Breakeven Price Change Simulator

Test a SaaS price change before shipping it. Enter the prices charged today and the prices under consideration, and the simulator shows what the change does to conversion, tier mix, MRR and gross profit, and how wrong the elasticity guess can be before the decision flips. Built with SvelteKit, Tailwind CSS, and Chart.js.

> Portfolio project. Built on the open-source [Pricing Strategy Sandbox](https://github.com/ugur10/pricing-strategy-sandbox) by ugur10. The default buyer-response values (elasticity, downgrade share, annual churn reduction) are placeholders, not benchmarks.

![The simulator with its default example: pricing inputs on the left, and on the right the verdict for raising one tier's price and the start of the break-even analysis](docs/screenshot.jpg)

## Features

- Current and proposed price per tier, with a slider that moves every proposed price by the same percentage
- A verdict on gross profit over 12, 24 or 36 months, with MRR, revenue and customer counts for both plans
- Break-even elasticity: the point at which the proposed prices stop paying off, stated as an elasticity and as a conversion rate
- Sensitivity table that reruns the proposal across a range of elasticities
- Price sweep chart of gross profit for uniform changes from -30% to +50%
- Unit economics at proposed prices (conversion, ARPU, gross margin, CAC, LTV, LTV to CAC, CAC payback), each with its change from current prices
- Buyer response assumptions: price elasticity, downgrades to a cheaper tier, and whether existing customers are grandfathered or repriced
- Optional levers for expansion revenue and annual billing terms
- Share link, autosave in the browser, CSV export of the projection, and a plain-text summary

## Tech Stack

- **Runtime:** Node.js with npm
- **Framework:** SvelteKit (Svelte 5 runes)
- **Language:** TypeScript
- **Styling:** Tailwind CSS with custom design tokens
- **Charts:** Chart.js 4
- **Tooling:** Vitest, ESLint, Prettier, TypeScript strict mode

## Getting Started

```bash
npm install
npm run dev
```

The dev server runs at `http://localhost:5173`. Edits hot-reload instantly.

### Quality checks

```bash
npm test          # 89 unit tests for the model, share links and exports
npm run lint      # ESLint + Svelte
npm run check     # svelte-check with strict TypeScript
npm run format    # Prettier check
npm run build     # Production build using Vite
```

The same five commands run in CI on Node 22 and 24, from `.github/workflows/breakeven.yml` at the repository root.

## Project Structure

```
src/
├─ lib/
│  ├─ components/        # PricingForm, Results, Sensitivity, Charts, MetricsCard,
│  │                     # ScenarioActions, NumberField, ChartCanvas, Header
│  ├─ stores/            # pricingStore.ts (inputs + derived model)
│  └─ utils/
│     ├─ formulas.ts     # the pricing model, pure functions
│     ├─ share.ts        # share links and saved state
│     ├─ export.ts       # CSV, text summary, verdict and break-even sentences
│     ├─ charts.ts       # Chart.js configurations
│     ├─ format.ts       # number formatting
│     └─ *.test.ts       # unit tests
├─ routes/
│  ├─ +layout.svelte     # Global styles + favicon
│  └─ +page.svelte       # Main layout, loads shared or saved scenarios
└─ app.css               # Tailwind base layers and custom utilities
```

## Pricing Model

The model compares two plans: the prices charged today and a set of proposed prices. Everything else (signups, churn, costs) is shared, so the difference between the plans comes only from the price change and the buyer response assumed for it. All of the logic is in `src/lib/utils/formulas.ts`.

### Demand

- Each tier has a current price, a proposed price, and a share of new customers at current prices. Shares are entered as typed and rescaled to 100% for the math.
- Demand is linear around the current price. For a tier whose price changes by a fraction `d`, new-customer volume is multiplied by `max(0, 1 + elasticity × d)`. With an elasticity of -1, a 10% increase removes 10% of that tier's new customers and a 10% cut adds 10%.
- A share of the buyers priced out of a tier move down to the next cheaper tier instead of leaving. They meet that tier's proposed price, so fewer move down if it also went up. For a price cut, the same share of the extra buyers are upgrades pulled from the next cheaper tier and not net new customers.
- Total new customers can never exceed signups.

### Costs

- **Acquisition spend is held constant.** Spend is `CAC × new customers` at current prices and stays the same under the proposed plan, so CAC rises when the same spend converts fewer buyers.
- **Cost to serve is a fixed amount per customer.** It is set from the gross margin entered for current prices: `current price × (1 - gross margin)` per tier. A higher price therefore widens gross margin and a discount narrows it.
- Gross margin is `(ARPU - cost to serve) / ARPU`. CAC is not part of it.

### Unit economics

- **ARPU** is the average realized monthly price across the plan's mix of new customers.
- **LTV** is gross profit per new customer over their lifetime, capped at 60 months: `ARPU × S((1 - churn) × (1 + expansion)) - cost to serve × S(1 - churn)`, where `S(r) = 1 + r + r² + ...` over 60 terms. The cap keeps LTV finite at very low churn or when expansion outpaces churn.
- **LTV to CAC** is LTV divided by CAC.
- **CAC payback** is `CAC / (ARPU - cost to serve)` in months.
- A metric with no meaningful value is shown as `n/a` or `never` and not as zero. Examples: payback when a customer earns no gross profit, or ARPU for a plan that wins no customers.

### Projection

- Each month the existing customer base shrinks by churn, earlier cohorts shrink by churn and grow by expansion, and a new cohort joins.
- Existing customers are assumed to be spread across tiers like new customers. By default they keep their current prices (grandfathered). With repricing switched on they move to proposed prices in month 1, and a share of those facing an increase cancel, using a separate elasticity for existing customers.
- Gross profit is revenue minus cost to serve. It excludes acquisition spend, which is the same under both plans and so does not affect the comparison.

### Annual billing

Each plan has a share of customers on annual billing and the discount they get. Realized price is `list price × (1 - annual share × annual discount)`, and monthly churn is reduced for the annual share. The share on annual is an input for each plan. The model does not predict take-up from the discount and does not count the cash-flow benefit of being paid up front.

### Break-even, sensitivity and sweep

- **Break-even** searches elasticities from 0 to -5 for the value at which the proposed plan earns the same gross profit over the horizon as the current plan, keeping every other input as entered.
- **Sensitivity** reruns the proposed plan at elasticities of 0, -0.5, -1, -1.5, -2 and -3, plus the assumed value.
- **Price sweep** applies one percentage change to every current price, from -30% to +50% in 1% steps, and marks the change with the highest gross profit. It extends the elasticity assumption in a straight line, so it is less reliable the further it moves from current prices.

## Sample Results

With the default inputs (Starter $29, Pro $79, Enterprise $199 at a 55/30/15 mix, 2,500 signups a month, 8% conversion, 400 existing customers, 4% monthly churn, $320 CAC, 80% gross margin, elasticity -1, 25% downgrades, existing customers grandfathered) and a proposal to raise Pro to $89:

| Metric                      | Current  | Proposed |
| --------------------------- | -------- | -------- |
| New customers per month     | 200      | 194.3    |
| Conversion                  | 8.00%    | 7.77%    |
| ARPU                        | $69.50   | $71.43   |
| CAC                         | $320     | $329     |
| Gross profit over 12 months | $958,720 | $964,677 |

The proposal earns $5,958 more gross profit over 12 months (+0.6%) and breaks even at an elasticity of -1.17. At -1.5 it earns $11,351 less. Under the same assumptions the price sweep peaks near a uniform +13%.

For a single tier with no existing customers, the break-even matches the standard formula for a price change: a 10% increase at an 80% margin can lose up to `0.1 / (0.8 + 0.1) = 11.1%` of volume. The unit tests check this.

## Sharing and Saved State

- **Autosave.** Inputs are saved to `localStorage` as they change and restored on the next visit.
- **Share link.** "Copy share link" puts the inputs in the URL fragment (after the `#`), which the browser does not send to a server. Opening the link loads the scenario, replaces what was saved in that browser, and removes the fragment from the address.
- Anything read from a link or from storage is validated and clamped before it reaches the model.

## Known Limits

- The model does not estimate elasticity. Elasticity, downgrade share and annual take-up are assumptions to enter and test.
- Churn among new customers does not change with price.
- Buyers only move down one tier. A price increase on a cheaper tier does not push buyers up to a more expensive one.
- Pricing is per account per month. Per-seat and usage-based pricing are not modeled, so enter the average monthly revenue per account as the tier price.
- A free tier has no cost to serve.
- Amounts are in US dollars.
- The layout has been checked at desktop and tablet widths, not at phone width.

## Deployment

The project uses SvelteKit's adapter-auto, which picks an adapter on supported hosts such as Vercel. When deploying from this repository, set the project root to this folder. It has not been deployed yet.

```bash
npm run build
```

## How This Was Built

Built on the open-source [Pricing Strategy Sandbox](https://github.com/ugur10/pricing-strategy-sandbox) by ugur10, which provides the SvelteKit app shell, the visual design and the original calculator.

The pricing model, the comparison of current and proposed prices, the break-even and sensitivity analysis, share links, autosave, exports and the unit tests were added with AI assistance (Claude Code) in a pairing session. The tests, type-check, lint and production build were run before publishing, and the app was checked in a desktop browser.

## License

MIT. See [LICENSE](LICENSE). The original project states MIT in its README, and its copyright notice is kept in the license file.

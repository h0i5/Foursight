# Foursight

Read CONTRIBUTING.md before changing the site. In short: pages must load with no layout shift
and no signed-out flash. Use `AuthSwitch`/`SignedIn`/`SignedOut` for anything that differs by
sign-in state, make every skeleton the same size as what replaces it, and keep the Load check
workflow green. New pages go in `scripts/load-check.mjs`.

Green: `brand` (teal) for ticks, success, status and Buy; `positive`/`negative` only for price
and P&L direction. See CONTRIBUTING.md.

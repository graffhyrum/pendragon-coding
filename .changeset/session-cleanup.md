---
'pendragon-coding': patch
---

Clean up session leftovers: clear the four `oxlint` warnings in `src/e2e/theme-contrast.spec.ts` by importing `Page` as a type and sharing module-level `luminance`/`contrastRatio` helpers, remove the stray `---` line in `CHANGELOG.md` under `2.10.0`, upgrade `actions/setup-node` to `v7` and `nwtgck/actions-netlify` to `v4.0` (Node 24 runtime), and align `AGENTS.md` command docs with the check-only quality gate.

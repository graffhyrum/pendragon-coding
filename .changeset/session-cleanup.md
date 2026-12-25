---
'pendragon-coding': patch
---

Clean up session leftovers and update Bun requirement to `1.5.x`: clear the four `oxlint` warnings in `src/e2e/theme-contrast.spec.ts` by importing `Page` as a type and sharing module-level `luminance`/`contrastRatio` helpers, remove the stray `---` line in `CHANGELOG.md` under `2.10.0`, upgrade `actions/setup-node` to `v7` and `nwtgck/actions-netlify` to `v4.0` (Node 24 runtime), align `AGENTS.md` command docs with the check-only quality gate, pin `.bun-version` to `1.5.0` (used by `ci.yml` via `bun-version-file`), require Bun `>=1.5.0` in `engines` and `.agents/environment.json`, and bump `@types/bun` to `^1.5.0`.

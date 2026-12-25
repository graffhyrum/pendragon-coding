---
'pendragon-coding': minor
---

Clean up session leftovers, require Bun `1.5.x`, and swap type checking, linting, and formatting to Bun 1.5's built-in `bun check`, `bun lint`, and `bun fmt` (removing `oxfmt`, `oxlint`, `tsrs`, and `@typescript/native-preview` from `devDependencies` while keeping `.oxlintrc.json` and `.oxfmtrc.json` as shared configs). Also clears the four `oxlint` warnings in `src/e2e/theme-contrast.spec.ts`, removes the stray `---` line in `CHANGELOG.md` under `2.10.0`, upgrades `actions/setup-node` to `v7` and `nwtgck/actions-netlify` to `v4.0`, and aligns `AGENTS.md` and docs with the Bun 1.5 toolchain.

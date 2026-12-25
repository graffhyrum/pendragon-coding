---
'pendragon-coding': patch
---

Run `bunx astro sync` before `tsrs` in `bun typecheck` so clean checkouts (CI, deploy, and pre-push) generate `.astro` content types before type checking.

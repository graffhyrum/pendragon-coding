---
'pendragon-coding': patch
---

Upgrade development dependencies to latest versions (Astro, oxfmt, oxlint, happy-dom, caniuse-lite), keep TypeScript on v6 for Astro compatibility, and switch type checking to `tsrs` (covering `.astro` files via content mapper) so `bun vet` stays green.

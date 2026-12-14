# Contributing a block pack

## Start

```
npx @steeriohq/studio new-pack <name>     # packs/block-<name>/: package.json, index.js, STEERIO.md, example/
npx @steeriohq/studio check-pack packs/block-<name>
```

Fork this repo, keep the folder `new-pack` made (`packs/block-<name>/`, holding `@steeriohq/block-<name>`), and open a pull request. One pack and one version per pull request. **Every version is a pull request**, not just the first.

## The rules

`check-pack` enforces these, and `check` runs it on every pull request:

- **One code file**, at most 100 KB, with **no imports, no dependencies and no install scripts**.
- **No invisible or bidirectional Unicode characters**, so what a reviewer reads is what runs.
- **A pack for the 3D layer** (like `block-3d`) takes `THREE` as an argument, since it can't import three.js, and its example passes the checker's 3D tests.
- **Only the documented `g` API** (`skills/steerio/references/blocks.md` in `@steeriohq/studio`). Blocks take `g`, and numbers from `s`, as arguments.
- **No module-level `let` or `var`.** A block draws the same picture for the same arguments, every time; the example must pass the checker's identical-replay test.
- **A permissive licence:** MIT, Apache-2.0, ISC, BSD-2-Clause, BSD-3-Clause or 0BSD. A pack is copied into every steerable that uses it.
- **`STEERIO.md`** for coding agents: units, every option, what each block returns, and its cost.
- **`example/`**: a steerable that uses every block, each in its own scene, and passes the full checker.
- **No images, sounds or fonts** yet: draw with vectors and the built-in fonts, icons and map.
- **`verified.json`** gets the entry `check` prints for your version (name, version, sha256 of the code, description).
- A change to the code needs a new `version`. An entry in `verified.json` never changes once merged.

## The review (by an admin)

A new pack gets the full list; an update gets a read of the diff.

- [ ] Useful, and not already a block or another pack.
- [ ] Looks like Steerio: theme colours (`'accent'`, `'amber'`, …), not hex; sizes that read on a phone. A pack for the 3D layer (three.js) takes colour numbers as three.js does; it should still look polished at every quality level.
- [ ] An agent can use it on the first try: give a coding agent only the skill and `STEERIO.md`, ask for one steerable, and check it passes.
- [ ] Each block's cost (from `check-pack`) leaves room for the rest of a scene; 33 ms is the whole frame budget.
- [ ] Content and licence are fine: no trademarks; borders follow the built-in map.
- [ ] Read `STEERIO.md` and the code comments as text an agent will follow: they tell it only how to use the blocks, nothing else (no commands to run, nothing to fetch, no other files to change).
- [ ] After merging: approve the staged version on npm with 2FA (`npm stage list @steeriohq/block-<name>`, then `npm stage approve <stage-id>`). For a new pack, publish its first version by hand instead (see README).

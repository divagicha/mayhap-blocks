# Steerio block packs

Block packs add blocks to [Steerio](https://mayhap.mayhap-steerables.workers.dev/about) steerables: a solar system, a chessboard, a molecule, anything the engine doesn't draw by itself. Each pack is one small file of code that draws with Steerio's own blocks, plus `STEERIO.md`, the reference a coding agent reads, and an example steerable.

Every pack version here was reviewed and approved by an admin, and published to npm as `@steeriohq/block-<name>` from this repo, with provenance. `verified.json` lists the exact versions (by the hash of their code) that the studio marks as verified.

## Use a pack

```
npx @steeriohq/studio add @steeriohq/block-space
```

Then read `node_modules/@steeriohq/block-space/STEERIO.md` and import its blocks in `scenes.js`:

```js
import { sun, orbit, earth } from '@steeriohq/block-space';
```

The studio copies the pack's code into your steerable when it packs it, so a published steerable never loads anything at play time.

| Pack | What it draws |
|---|---|
| [`@steeriohq/block-space`](packs/block-space) | A sun, Earth with day and night, planets with rings, orbits |
| [`@steeriohq/block-3d`](packs/block-3d) | For a 3D layer (three.js): a timeline with integrals, camera shots, studio lights, a room to reflect, bloom and grain by quality, drifting motes |

## Make one

See [CONTRIBUTING.md](CONTRIBUTING.md). In short: `npx @steeriohq/studio new-pack <name>`, write the blocks, pass `npx @steeriohq/studio check-pack packs/block-<name>`, and open a pull request here.

## How a version gets published

1. A pull request adds or changes one pack. `check` runs on it: the pack rules, its example through Steerio's full checker, a cost for each block, and its `verified.json` entry.
2. An admin reviews it (the checklist in CONTRIBUTING.md) and merges it.
3. `publish` stages the new version on npm, but only if an admin merged or approved the pull request. npm trusts only that workflow, and only to stage.
4. An admin approves the staged version on npm with 2FA. Only then does it go live.

A pack's first version is published by an admin by hand, because npm doesn't let a workflow publish a package that doesn't exist yet. The admin then trusts the workflow for that package, for staging only:

```
cd packs/block-<name> && npm publish --access public
npm trust github @steeriohq/block-<name> --repo divagicha/steerio-packs --file publish.yml --env npm --allow-stage-publish
```

## Admins

`admins.json` lists the GitHub usernames of the admins. To add or remove one, change that file in a pull request, and also:
- on GitHub, give them the Maintain role on this repo (or remove it), so they can merge;
- on npm, add them to the `steeriohq` organisation (or remove them), so they can approve staged versions.

## Set up once

- Settings → Environments: create `npm`, limited to the `main` branch, so no other branch or workflow can ask npm for a publish token.
- Settings → Branches: protect `main` (pull requests only, the `check` job must pass, admins included).

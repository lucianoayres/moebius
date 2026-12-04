# Moebius B7

This repository is **Moebius B7**: a modified copy of [Moebius](https://github.com/blocktronics/moebius)
(by Andy Herbert, Apache-2.0), maintained by lucianoayres for the Blocktronics art workflow.
It is driven by **B7 Studio**, a separate standalone dashboard (repo `lucianoayres/b7-studio`).

## Rules for agents (read first)

- **Never open pull requests or issues on `blocktronics/moebius`**, and never push to the `upstream`
  remote. All work targets `lucianoayres/moebius` (the `gh` default repo). Contributing back to the
  original project happens only if the owner explicitly asks for that specific contribution.
- `upstream` is fetch-only (its push URL is `DISABLED`) so changes in the original can be inspected:
  `npm run upstream:check` lists commits there that this branch doesn't have. Bringing one in
  (`git cherry-pick` or `git merge upstream/master`) is always a deliberate owner decision.
- Work on the `b7` branch. `master` mirrors the original project.
- Keep changes additive where possible (new modules over rewrites of upstream files), so upstream
  fixes stay easy to pull in.
- Apache-2.0: keep `LICENSE` and credit the original; note changes in files you modify.
- Never commit secrets: no Moebius server member hostnames, passwords or tokens.

## Launch interface (implemented, `app/b7/`)

`moebius-b7 --help` documents it; `docs/B7-CLI.md` has examples. Modules: `args.js` (parsing, unit-tested), `main.js` (identity:
name "Moebius B7", own settings folder seeded from stock Moebius prefs; single instance; launching),
`doc_hooks.js` (editor side: row jump, guide, reference layer, banner, read-only, timer, cursor
reporting), `export_renderer.js` (headless `export --png` / `info --json`, chunked so tall pieces fit),
`state.js` (`~/.local/state/moebius-b7/sessions.json`: last cursor row per saved file).
`placement.js` (new document windows always open on the primary monitor: centred, or cascading while
that stays on it; unit-tested).
`moebius-b7 --version --json` lists capabilities for B7 Studio.

Edits to upstream files are marked `Moebius B7` (app/moebius.js, app/controller.js, app/window.js).

## Tests

- `npm run test:b7`: unit tests (node:test).
- `npm run test:b7:e2e`: drives the real editor with Playwright-Electron. Needs a display, Playwright
  (`PLAYWRIGHT_PATH`, default ~/dev/ansicrime/node_modules/playwright), `B7_TEST_ART` (any .ans with
  100+ rows) and `B7_TEST_IMAGE` (any image). Works on copies in a temp folder. Close your own Moebius B7 first: the test editor shares its single-instance lock
  and settings folder.

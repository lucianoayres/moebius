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

## What B7 Studio needs from Moebius B7

A documented launch interface (planned): `--row N`, `--new --columns --rows --guide`, `--reference
<image> --timer <min>`, `--view` (read-only), `--connect <server> --row N`, headless
`moebius export --png`, `--version --json` (capabilities), single instance, and a record of each
file's last cursor row. Moebius B7 installs alongside stock Moebius with its own app id and settings.

# Stard

Find the dead repos in your GitHub stars, then tag, rate and sort the rest into Lists that sync back to GitHub.

```bash
npx gh-stard
```

Uses your `gh` login (or `GITHUB_TOKEN`) and opens http://127.0.0.1:5185. Ctrl-C to quit.

- Backs up your stars and Lists to `~/.github-stars-organizer/backups/` before every launch.
- Your token and data stay on your machine. No telemetry. Matches, team links and README cards use stard.armanckeser.com.

## Check a project for dead packages

```bash
npx gh-stard dead
```

Run this in a folder with a `package.json` or `.mcp.json`. It lists the npm packages whose repo is archived or that are deprecated, with a hand-picked replacement where there is one. If there is a `package-lock.json`, it also lists the installed versions nobody supports anymore and which of your packages brought them in. It changes nothing and needs no login. Or paste this to Claude Code, Cursor or Codex:

> Run npx gh-stard dead and tell me which packages are dead and what to use instead.

Source and demo: https://github.com/armanckeser/stard

Copyright (C) 2026 Armanc Keser. AGPL-3.0-or-later, with absolutely no warranty. Bundled licenses are in `dist/THIRD-PARTY-LICENSES.txt`. Not affiliated with or endorsed by GitHub.

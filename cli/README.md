# github-stars-organizer

Find the dead repos in your GitHub stars, then tag, rate and sort the rest into Lists that sync back to GitHub.

```bash
npx github-stars-organizer
```

Uses your `gh` login (or `GITHUB_TOKEN`) and opens http://127.0.0.1:5185. Ctrl-C to quit.

- Backs up your stars and Lists to `~/.github-stars-organizer/backups/` before every launch.
- Your token and data stay on your machine. No telemetry. Matches, team links and README cards use stard.armanckeser.com.

Source and demo: https://github.com/armanckeser/stard

Copyright (C) 2026 Armanc Keser. AGPL-3.0-or-later, with absolutely no warranty. Bundled licenses are in `dist/THIRD-PARTY-LICENSES.txt`. Not affiliated with or endorsed by GitHub.

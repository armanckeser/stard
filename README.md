<h1 align="center"><img src="public/favicon.svg" alt="" width="64" /><br>Stard</h1>

<p align="center"><b>Find the dead repos in your GitHub stars</b></p>

<p align="center">See what to use now, then sort the rest. Type any GitHub username, no sign-in.</p>

<p align="center">
  <a href="https://stard.armanckeser.com/dead"><img src="https://img.shields.io/badge/Check_my_stars-2f9e7a?style=for-the-badge" alt="Check my stars" height="36"></a>
</p>

<p align="center">
  <a href="https://stard.armanckeser.com/hub?user=armanckeser"><img src="img/home.jpg" alt="Stard's home for armanckeser: 13 of 486 starred repos died, macro had 83 stars when they starred it and has 7,272 now, and 2026 made them a Collector, beside their character and their strongest repos as creatures" width="880" /></a>
</p>

- **[Dead repos](#dead-repos).** The archived repos you starred, with live replacements.
- **[Insights](#what-your-stars-say).** What you starred before most people did, your year, and how your taste changed.
- **[Play](#play-with-them).** Every repo you starred is a card. Build a team and beat other developers.
- **[README cards](#profile-readme-cards).** Your top four, reviews and Lists on your GitHub profile.
- **[Organize](#organize-your-stars).** Sort stars into GitHub Lists, with tags, notes and ratings: `npx gh-stard`

<p align="center">If Stard is useful to you, a star on this repo helps other people find it.</p>

## Dead repos

<p align="center">
  <a href="https://stard.armanckeser.com/dead"><img src="img/dead-stars.png" alt="Stard checking 486 GitHub stars: 13 are archived repos, each listed next to live repos that do the same job, such as microsoft/agent-framework for microsoft/autogen" width="880" /></a>
</p>

Each archived repo you starred, next to the live ones that do the same job. **[Check your stars](https://stard.armanckeser.com/dead)**.

## What your stars say

<table>
  <tr>
    <td width="50%"><a href="https://stard.armanckeser.com/finds"><img src="img/early-finds.png" alt="armanckeser's 44 early finds: each repo's stars as a line, all lined up on the day it was starred, with macro 88 times bigger since" /></a></td>
    <td width="50%"><a href="https://stard.armanckeser.com/explore"><img src="img/your-taste.png" alt="In 2026 armanckeser left Python for TypeScript: every star since 2021 as one dot, stacked by month and colored by language" /></a></td>
  </tr>
  <tr>
    <td><b><a href="https://stard.armanckeser.com/finds">Early finds</a></b><br>The young repos you starred this year, and how each grew after.</td>
    <td><b><a href="https://stard.armanckeser.com/explore">Your taste</a></b><br>Every star you gave as one dot, by language, by what is still alive, or by List.</td>
  </tr>
</table>

**[2026 Wrapped](https://stard.armanckeser.com/wrapped)** is your year in stars, and the game class you star like. Every page here has a link to share.

<p align="center">
  <a href="https://stard.armanckeser.com/wrapped/armanckeser"><img src="https://stard.armanckeser.com/api/card/wrapped/poster.png?user=armanckeser" alt="armanckeser's 2026 in GitHub stars: how many, and the star type they add up to" width="880" /></a>
</p>

## Play with them

<p align="center">
  <a href="https://stard.armanckeser.com/run"><img src="img/run.gif" alt="A round of the game: cards bought from the shop go straight onto the board, two teams of creatures fight and the round is won, then the game ends with 5 wins and 1 loss and shows the final team" width="480" /></a>
</p>

Buy cards drawn from your stars, place them on the board, and press **Fight**. Cards that share a language or topic make each other stronger. Five wins takes the game, three losses ends it. **[Play](https://stard.armanckeser.com/run)**, or [battle a friend](https://stard.armanckeser.com/battle).

## Profile README cards

<p align="center">
  <a href="https://stard.armanckeser.com/compose"><img src="img/stard-top4.svg" alt="octocat's top four repos on GitHub: astral-sh/uv, immich-app/immich, BurntSushi/ripgrep, sveltejs/svelte" width="880" /></a>
</p>

[Type your username](https://stard.armanckeser.com/compose), pick your top four, and copy the Markdown into your profile README. Reviews and Lists make cards too. They are plain images, so there is nothing to install or keep running.

Or let your agent do it: `npx skills add armanckeser/stard`, then ask it to "make my Stard profile".

## Organize your stars

<p align="center">
  <img src="img/lists.png" alt="A List called Run Your Server: 28 repos grouped by health, with stars, language and last push for each" width="880" />
</p>

- **GitHub Lists.** Sort by hand, or let Claude Code or Codex suggest Lists and do the sorting. Every change syncs back to GitHub.
- **Tags, notes and 1–5 ratings** you can search and filter by.
- **A health score per repo**, from its commits, issues, contributors, star growth and releases.
- **Private.** Your token stays on your own machine or server, with no telemetry. Matches, team links and README cards use stard.armanckeser.com.
- **A backup before every launch** with `npx`, and a restore that only adds back what's missing.

### Option A: npx (recommended)

Needs Node.js 22+ and the [GitHub CLI](https://cli.github.com/) logged in. Nothing to host:

```bash
npx gh-stard
```

### Option B: self-host with Docker

<details>
<summary>One command, or your server's app store (Cosmos, CasaOS, Runtipi, Portainer)</summary>

<br>

Needs Docker and a [classic token](https://github.com/settings/tokens/new?scopes=repo&description=Stars%20Organizer) with the `repo` scope, which is what lets Stard edit your Lists and unstar repos. Stard never reads or changes code; the key icon beside **Import Stars** shows which account and scopes the app is using. No clone:

```bash
GITHUB_TOKEN=ghp_... docker compose -f oci://ghcr.io/armanckeser/github-stars-organizer-stack:latest up -d
```

Open http://localhost:8080 and press **Import Stars**. That runs three containers (the app, Postgres and Electric); `ghcr.io/armanckeser/github-stars-organizer:aio` is all three in one, with the data under `/data`:

```bash
docker run -d -p 8080:8080 -v stars-data:/data -e GITHUB_TOKEN=ghp_... ghcr.io/armanckeser/github-stars-organizer:aio
```

The token can unstar repos and edit your Lists, so anyone who can reach the port can too. Set `AUTH_PASSWORD` to require a password, or sign in through your OIDC provider (Authentik, Authelia, Pocket ID...) with `AUTH_ENABLED=1` and the `OIDC_*` settings in [docker-compose.selfhost.yml](docker-compose.selfhost.yml). Or leave both unset behind a proxy that already checks who gets in.

**From your server's app store:** add the catalog once, then install Stard like any other app.

| Server | Where | Paste |
| --- | --- | --- |
| Cosmos | Market → Sources → Add Source | `https://armanckeser.github.io/selfhost-apps/servapps.json` |
| CasaOS / ZimaOS | App Store → Add Source | `https://github.com/armanckeser/selfhost-apps/archive/refs/heads/casaos.zip` |
| Runtipi | Settings → App Stores → Add App Store | `https://github.com/armanckeser/selfhost-apps` |
| Portainer | Settings → App Templates → URL | `https://armanckeser.github.io/selfhost-apps/portainer/templates.json` |

Unraid's Community Apps doesn't list Stard yet; [selfhost-apps](https://github.com/armanckeser/selfhost-apps#add-the-catalog-to-your-server) has the template to add by hand.

Umbrel isn't listed: Umbrel installs take no settings, and Stard needs the token.

An AI agent can act through the same API as the UI (`/api/*`). With sign-in on, the agent sends `Authorization: Bearer <AGENT_API_TOKEN>`; set that yourself, or read the token generated on first start from the `instance_secret` table. [AGENT-API.md](AGENT-API.md#self-hosted) lists the routes.

</details>

## For your coding agent

- **Check your stars before it suggests a library:** `npx gh-stard search pdf parser` lists the stars that match and whether each is still alive. Add this to your `CLAUDE.md` or `AGENTS.md`: "Before you suggest a library, tool or GitHub repo, run `npx gh-stard search <a few words>` to check what I already starred. If my pick is quiet or hasn't released in a year, say so and name the current alternative."
- **Find dead packages in a project:** `npx gh-stard dead` reads `package.json`, `package-lock.json` and `.mcp.json`, and says what to use now. No login needed.
- **Sort your stars:** the robot icon in the app gives you the prompt. [AGENT-API.md](AGENT-API.md) has the API.

## Compared with the alternatives

|  | GitHub's stars page | [Astral](https://astralapp.com) | [GithubStarsManager](https://github.com/AmintaCCCP/GithubStarsManager) | Stard |
|---|---|---|---|---|
| **Organizes with** | Lists, by hand | Tags, by hand | Its own categories, sorted by an AI with your API key | GitHub Lists, sorted by the Claude Code or Codex you already use |
| **Shows up on GitHub** | Yes | No, tags live in Astral | Yes, Lists sync both ways | Yes, Lists sync both ways |
| **Flags dead repos** | No | No | No | Health score per repo, plus active alternatives for dead ones |
| **Tags, notes, ratings** | No | Tags and notes | Tags | Tags, notes and 1–5 ratings |
| **Extras** | | Rule-based filters | Semantic search, release tracking, repo Q&A | A picture of every star you gave and what each year was about, backups before every launch |
| **How you run it** | Built in | Hosted, or self-host (PHP) | Desktop app or Docker | `npx`, or Docker |

<sub>Based on each project's README and website as of November 2026. Coming from Astral? Stard imports Astral's export: tags become Lists and notes carry over.</sub>

## Contributing

[CONTRIBUTING.md](CONTRIBUTING.md) has the dev setup.

Copyright (C) 2026 Armanc Keser. [AGPL-3.0-or-later](LICENSE), with absolutely no warranty. Not affiliated with or endorsed by GitHub. [Privacy](https://armanckeser.com/privacy#stard) · [Don't want to be played?](OPPONENTS.md#dont-want-to-be-played)

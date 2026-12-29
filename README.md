<h1 align="center"><img src="public/favicon.svg" alt="" width="64" /><br>Stard</h1>

<p align="center"><b>Find the dead repos in your GitHub stars</b></p>

<p align="center">See what to use now, then sort the rest. Type any GitHub username, no sign-in.</p>

<p align="center">
  <a href="https://stard.armanckeser.com/dead"><img src="img/dead-stars.png" alt="Stard checking 487 GitHub stars: 13 are archived repos, each listed next to live repos that do the same job, such as microsoft/agent-framework for microsoft/autogen" width="880" /></a>
</p>

<table align="center">
  <tr>
    <th width="20%"><a href="https://stard.armanckeser.com/dead">Dead stars</a></th>
    <th width="20%"><a href="#github-wrapped-2026-for-your-stars">Wrapped</a></th>
    <th width="20%"><a href="#play-with-them">Play</a></th>
    <th width="20%"><a href="#profile-readme-cards">README cards</a></th>
    <th width="20%"><a href="#organize-your-stars">Organize</a></th>
  </tr>
  <tr>
    <td>The archived repos you starred, with live replacements.</td>
    <td>Your year in stars on one card, and the class you star like.</td>
    <td>Every repo you starred becomes a card. Build a team and beat other developers.</td>
    <td>Your top four, reviews and Lists as cards for your GitHub profile.</td>
    <td>Sort stars into GitHub Lists, add tags and notes, and spot dead repos. Runs with <code>npx</code> or Docker.</td>
  </tr>
  <tr>
    <td align="center"><a href="https://stard.armanckeser.com/dead">Check my stars</a></td>
    <td align="center"><a href="https://stard.armanckeser.com/wrapped">See my year</a></td>
    <td align="center"><a href="https://stard.armanckeser.com/run">Play</a></td>
    <td align="center"><a href="https://stard.armanckeser.com/compose">Make my cards</a></td>
    <td align="center"><a href="#option-a-npx-recommended">Install</a></td>
  </tr>
</table>

<p align="center">
  <a href="https://stard.armanckeser.com/">Open Stard</a> ·
  <a href="https://stard.armanckeser.com/guides/">Guides</a> ·
  <a href="https://www.npmjs.com/package/github-stars-organizer">npm</a> ·
  <a href="AGENT-API.md">Agent API</a> ·
  <a href="#option-b-self-host-with-docker">Self-host</a>
</p>

<p align="center">If Stard is useful to you, a star on this repo helps other people find it.</p>

## Organize your stars

I starred hundreds of repos over the years and could never find anything again. GitHub has Lists now, but sorting 500 stars into them one dropdown at a time is nobody's idea of a weekend, and a good chunk of what I had starred was dead anyway. Stard started as Stars Organizer to fix that:

- **GitHub Lists.** Sort stars into your Lists by hand, or let Claude Code or Codex suggest Lists and do the sorting. Every change syncs back to GitHub.
- **Tags, notes and 1–5 ratings** on top of your stars. Search finds tags and notes, and the table filters by tag or rating.
- **Dead repos flagged.** Every repo gets a health score, and the abandoned repos come with active alternatives.
- **Yours to run.** `npx` on your machine, or self-host with Docker. Your token stays on your own machine or server.

<p align="center">
  <img src="img/hero.gif" alt="Opening a repo's health breakdown, rating the repo four stars and adding a note, opening the Homelab list, then the Explore dashboard" width="800" />
</p>

### Option A: npx (recommended)

Needs Node.js 22+ and the [GitHub CLI](https://cli.github.com/) logged in. Nothing to host:

```bash
npx github-stars-organizer
```

### Option B: self-host with Docker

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

## Play with them

Every repo you've starred is a card. Build a team and beat other developers. [Play with your username](https://stard.armanckeser.com/run).

<p align="center">
  <a href="https://stard.armanckeser.com/run"><img src="img/run.gif" alt="A round of a run in the demo: cards bought from the shop go straight onto the board, two teams of creatures fight and the round is won, then the run finishes with 5 wins and 1 loss and shows the final team" width="480" /></a>
</p>

- Type a GitHub username, no sign-in. The shop deals cards from that account's stars, shuffled afresh for every run.
- Buy cards onto your Drafts shelf, drag them onto your half of the board, then press **Fight**. Every card acts at once.
- Cards that share a language or topic make a set, ticked off like a pull request's checks. After rounds 2 and 4 you pick one of three boosts.
- 5 wins finishes a run, 3 losses ends one.

## Profile README cards

<p align="center">
  <a href="https://stard.armanckeser.com/compose"><img src="img/stard-top4.svg" alt="octocat's top four repos on GitHub: astral-sh/uv, immich-app/immich, BurntSushi/ripgrep, sveltejs/svelte" width="880" /></a>
</p>

<p align="center">
  <a href="https://stard.armanckeser.com/compose"><img src="https://img.shields.io/badge/Make_yours-2f9e7a?style=for-the-badge" alt="Make yours" height="36"></a>
</p>

<p align="center"><sub>Put in any GitHub username, no sign-in. If you like Stard, a star helps others find the project.</sub></p>

Your stars say what you actually use, and nobody can see them. Stard turns them into something for your GitHub profile: your top four repos, short reviews in your own words, and your Lists, each drawn as a card.

**1. Pick your top four.** The four repos you would put on a poster. Every repo gets a poster in the colour of its language, filled up to a line that tracks how busy the repo was over the past year: a repo winding down drains to grey.

**2. Review what you use.** A rating out of five and a sentence or two. The card links to the repo.

<p align="center">
  <img src="img/stard-review.svg" alt="A review card: BurntSushi/ripgrep, rated 4.5 of 5 by octocat, with two sentences on why" width="880" />
</p>

**3. Show your Lists.** Each GitHub List becomes a card, with the repos folded underneath. Archived and quiet repos are left out, so the list doesn't send people to dead projects.

<p align="center">
  <img src="img/stard-list.svg" alt="A List card: Run your server, a list of 28 repos by octocat, with six posters" width="880" />
</p>

**4. Copy the Markdown into your README.** The cards are plain images served from a link, so there is nothing to install or keep running. Paste them into the README of the repo named after your username and they show on your GitHub profile.

Three ways to make one:

- **In the browser.** Open the [demo](https://stard.armanckeser.com/compose), type your username and press **Load**, arrange the sections, copy.
- **With your agent.** `npx skills add armanckeser/stard`, then ask Claude Code or Codex to "make my Stard profile". The agent asks which repos are your favorites and why, and writes the README with you. The **Profile** screen has a copy-paste prompt for agents without skills.
- **On your own machine.** `npx github-stars-organizer` runs the full app on localhost with your [GitHub CLI](https://cli.github.com/) login (`gh auth login`). Ratings and notes you already keep there become your reviews.

## GitHub Wrapped 2026, for your stars

<p align="center">
  <a href="https://stard.armanckeser.com/wrapped/armanckeser"><img src="https://stard.armanckeser.com/api/card/wrapped/poster.png?user=armanckeser" alt="armanckeser's 2026 in GitHub stars: repos starred, stars by month, top languages, earliest find and how many are still alive" width="880" /></a>
</p>

Every year-in-review sums up commits. This one sums up what you starred, and names the game class you star like: Scout, Collector, Veteran and the rest. Open `https://stard.armanckeser.com/wrapped/<username>`: no sign-in, public stars only.

- How many repos you starred this year, and the month you starred most.
- Your top three languages.
- Your earliest find: the most-starred repo you starred within 30 days of its creation.
- How many of the year's stars are still alive: pushed to in the last 90 days and not archived.

The page has a card for your README, buttons to post it on X or Bluesky, and a link to sort those stars into Lists. Stars are read once a day and counted by UTC month; a year past 1,000 stars shows as "1,000+".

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

## What's inside

| | |
|---|---|
| **Lists** | Your GitHub Lists, plus a "Not in any list" pile to sort. Every change syncs back to GitHub. |
| **Health score** | 0 to 10 from last commit, closed vs open issues, contributors, star growth and last release. Archived repos score 0. |
| **Similar repos** | For any star, and active alternatives for the ones nobody maintains anymore. |
| **Tags, ratings, notes** | On top of your stars, with as many tags as you like. Search finds tags and notes, and the table filters by tag or rating. |
| **Insights** | Early finds: the young repos you starred before most people did, and how each grew after. Your taste: every star you gave as one dot, colored by language, by whether the repo is still alive or by List, with what each year was about and which big repos died. |
| **README** | Your top four, your reviews and your Lists as cards for a GitHub README, with archived and quiet repos left out. Copy or download the Markdown. |
| **Play** | A run in the browser: buy cards drawn from your stars, place them on a board, build sets and pick boosts, and fight other teams, until 5 wins or 3 losses. [Play one](https://stard.armanckeser.com/run). |
| **Battle** | Two GitHub usernames, and each one's team of four (an ace they pick and three drawn from their stars each day) fights as trading cards in an arena: level from stars, HP from contributors, attack from commits, type from the language. A repo you own is shiny. Build a character on the README screen (a figure, a class with a perk, a motto), paste its card into your README, and the game reads your character from there. From your own copy you can challenge someone to a real match: turn by turn, over hours or days, with a GitHub Discussion on your profile repo as the whole record. Every move is a comment, the dice are public, and nothing is stored anywhere else. [Try one](https://stard.armanckeser.com/battle). The plan for the full game, played in GitHub Discussions, is in [#45](https://github.com/armanckeser/stard/issues/45). |
| **AI sorting** | Claude Code, Codex or any agent that can run `curl` reads your stars, suggests Lists and sorts repos into them once you agree. The robot icon beside **Import Stars** gives you the prompt, or install the skill with `npx skills add armanckeser/stard`. [AGENT-API.md](AGENT-API.md) has the API. |
| **Search for your agent** | `npx github-stars-organizer search pdf parser` lists the stars that match, with their Lists and whether each is still alive. To have Claude Code or Codex check your stars before suggesting a library or tool, add this line to your `CLAUDE.md` or `AGENTS.md`: "Before you suggest a library, tool or GitHub repo, run `npx github-stars-organizer search <a few words>` to check what I already starred. If my pick is quiet or hasn't released in a year, say so and name the current alternative." |
| **Dead packages in a project** | `npx gh-stard dead` reads a project's `package.json` and `.mcp.json`, and lists the npm packages whose repo is archived or that are deprecated, with what to use now. It also reads `package-lock.json` for installed versions nobody supports anymore, and says which of your packages brought them in. No login needed. |
| **Backups** | A backup before every launch, and a restore that only adds back what's missing. |
| **Private** | Your token never leaves your machine. No telemetry. Matches, team links and README cards use stard.armanckeser.com. |

<p align="center">
  <img src="img/lists.png" alt="A List called Run Your Server: 28 repos grouped by health, with stars, language and last push for each" width="760" />
  <br><sub><b>Lists.</b> The same table inside a List, with a health score on every repo.</sub>
</p>

## Is this for you?

**Yes, if** you have a few hundred stars you never look at, you already use (or want to use) GitHub Lists, or you want to know which of your stars quietly died.

**Not yet, if** you want semantic search over READMEs or release notifications (GithubStarsManager does both), or a hosted site you sign into (Astral has one).

## Contributing

[CONTRIBUTING.md](CONTRIBUTING.md) has the dev setup.

Copyright (C) 2026 Armanc Keser. [AGPL-3.0-or-later](LICENSE), with absolutely no warranty. Not affiliated with or endorsed by GitHub. [Privacy](https://armanckeser.com/privacy#stard) · [Don't want to be played?](OPPONENTS.md#dont-want-to-be-played)

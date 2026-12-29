---
title: "Find dead and archived repos in your GitHub stars · Stard"
description: "List the archived and abandoned repos in your GitHub stars with one command, then score every star's health from commits, issues, contributors and releases."
ogTitle: "Find the dead repos in your GitHub stars"
ogDescription: "Archived repos, repos with no push in a year, and a health score that tells a finished tool from an abandoned one."
order: 6
card: "Find the dead repos in your stars"
blurb: "Archived repos, repos gone quiet, and a health score."
h1: "Find the dead repos in your stars"
lede: "Stars pile up for years, and a good share end up pointing at repos nobody maintains. <a href=\"/dead\">Check your stars in the browser</a>, or list them with two <a href=\"https://cli.github.com/\">GitHub CLI</a> commands."
more:
  - ["/guides/find-alternative-to-archived-github-repo/", "replace an archived repo"]
  - ["/guides/organize-github-stars/", "organize your stars"]
  - ["/guides/export-github-stars/", "export your stars"]
  - ["/guides/github-star-lists-limit/", "the 32-List limit"]
jsonLd:
  - "{\"@context\":\"https://schema.org\",\"@type\":\"TechArticle\",\"headline\":\"Find dead and archived repos in your GitHub stars\",\"datePublished\":\"2026-11-29\",\"dateModified\":\"2026-12-28\",\"author\":{\"@type\":\"Person\",\"name\":\"Armanc Keser\",\"url\":\"https://github.com/armanckeser\"},\"publisher\":{\"@type\":\"Organization\",\"name\":\"Stard\",\"url\":\"https://stard.armanckeser.com/\"}}"
---
## Archived repos

```
gh api "user/starred?per_page=100" --paginate \
  --jq '.[] | select(.archived) | .full_name'
```

The owner marked these read-only: no more fixes, no more releases.

## No push in a year

```
gh api "user/starred?per_page=100" --paginate \
  --jq '.[] | select(.pushed_at < "2025-11-29") | "\(.pushed_at[:10]) \(.full_name)"'
```

Change the date to a year before today. Dates compare as text, so any ISO date works.

## How to tell if an open source project is abandoned

Open the repo on GitHub and check four things:

1. **The banner.** "This repository has been archived by the owner" means the work has stopped.
2. **The README.** Look for "maintenance mode", "no longer maintained" or a link to a successor near the top.
3. **The issues.** Sort by newest. Recent bug reports with no reply from a maintainer are the strongest sign on a repo that isn't archived.
4. **The commits.** Skip the bot commits and find the last change a person made.

If the project is abandoned, [look for an active fork or a replacement](/guides/find-alternative-to-archived-github-repo/).

## A quiet repo can still be fine

A small CLI or a finished library can go a year without a commit and still work. One date can't tell that apart from a project left to rot, so Stard scores every starred repo from 0 to 10 on five signals:

- How recent the last commit is (30%)
- The share of issues that got closed (20%)
- How many people contribute (20%)
- How fast stars are still coming in (15%)
- How recent the last release is (15%)

Archived repos score 0. For the abandoned repos, Stard suggests active alternatives, so you can swap a dead star for a live one, unstar the rest, and free up room in your [32 Lists](/guides/github-star-lists-limit/).

<aside class="cta"><h2>Score your own stars</h2><p>Stard is free and open source. The health score needs a GitHub login, so run Stard on your machine:</p><pre><code>npx github-stars-organizer</code></pre><a class="button" href="https://github.com/armanckeser/stard">Stard on GitHub</a><a class="button alt" href="/organize">Try the demo first</a></aside>

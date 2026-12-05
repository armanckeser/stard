---
title: "GitHub Wrapped 2026: your year in review, from your stars · Stard"
description: "GitHub has no official Wrapped. Make your GitHub Wrapped 2026 from the repos you starred, with a card for your profile README. No token needed. Plus commands for your commit year."
ogTitle: "GitHub Wrapped 2026 for your stars"
ogDescription: "Your year of GitHub stars on one card. Public stars only, no sign-in."
ogImage: "https://stard.armanckeser.com/guides/img/wrapped-deck-simonw.jpg"
twitterCard: "summary_large_image"
order: 1
card: "GitHub Wrapped 2026 for your stars"
blurb: "A year in review from your username, a README card, and your commit year from the terminal."
h1: "GitHub Wrapped 2026 for your stars"
lede: "GitHub publishes no official Wrapped. Developers build their own, and the quickest one needs nothing but a username: a year in review from the repos you starred."
more:
  - ["/guides/github-profile-readme-cards/", "profile README cards"]
  - ["/guides/export-github-stars/", "export your stars"]
  - ["/guides/organize-github-stars/", "organize your stars"]
jsonLd:
  - "{\"@context\":\"https://schema.org\",\"@type\":\"TechArticle\",\"headline\":\"GitHub Wrapped 2026 for your stars\",\"datePublished\":\"2026-11-30\",\"author\":{\"@type\":\"Person\",\"name\":\"Armanc Keser\",\"url\":\"https://github.com/armanckeser\"},\"publisher\":{\"@type\":\"Organization\",\"name\":\"Stard\",\"url\":\"https://stard.armanckeser.com/\"}}"
---
<figure><img src="/guides/img/wrapped-deck-simonw.jpg" width="1240" height="548" alt="Stard Wrapped for simonw as four slides: The Archivist with 145 stars in 2026, 3 picks that passed 10k stars after simonw starred them, ahead of 95.6% of cactus-compute/cactus stargazers, and an Epic player card"><figcaption>A real deck, for a real account.</figcaption></figure>

## Make yours

Go to [stard.armanckeser.com/wrapped](/wrapped), type a GitHub username and press <b>See my year</b>. The deck has up to four slides:

- Your star type, and how many repos you starred in 2026
- Your taste: picks that passed 10,000 stars after you starred them
- Your early call: how far ahead of a repo's other stargazers you were
- Your player card, ready for a run in the Stard game

Wrapped reads <b>public stars only</b>, and never asks for a token. There is nothing to sign in to. Stars are read at most once a day and months are counted in UTC, so a star you added a minute ago may take until tomorrow.

## Put the card on your profile README

The Wrapped page has a <b>README</b> button that copies this, with your username in place of `octocat`:

```
[![2026 in stars](https://stard.armanckeser.com/api/card/wrapped/poster.png?user=octocat)](https://stard.armanckeser.com/wrapped/octocat)
```

New to profile READMEs? [Add cards to your GitHub profile README](/guides/github-profile-readme-cards/).

## Your commit year, from the terminal

Stars show what caught your eye. For what you shipped, GitHub's own numbers come from one command with the [GitHub CLI](https://cli.github.com/):

```
gh api graphql -f query='{ viewer { contributionsCollection(from: "2026-01-01T00:00:00Z") {
  contributionCalendar { totalContributions }
  totalCommitContributions totalPullRequestContributions totalIssueContributions
  restrictedContributionsCount } } }'
```

`restrictedContributionsCount` counts private contributions you can't see in the public view, so a year of private work still shows up as a number. Run for one account, this returned 1,999 contributions, 585 of those commits and 249 pull requests.

## Your starred year as a list

```
gh api -H "Accept: application/vnd.github.star+json" "user/starred?per_page=100" --paginate \
  --jq '.[] | select(.starred_at >= "2026-01-01") | .repo.full_name'
```

The `star+json` header adds the date of each star. [Export every star with dates](/guides/export-github-stars/) as JSON or CSV.

<aside class="cta"><h2>See your 2026</h2><a class="button" href="/wrapped">Open Wrapped</a><a class="button alt" href="https://github.com/armanckeser/stard">Stard on GitHub</a></aside>

---
title: "Add cards to your GitHub profile README (and what to do when stats cards break) · Stard"
description: "Set up a GitHub profile README, add cards for your top repos, reviews and Lists with a generator, and fix broken readme stats images: rate limits, caching, paused deployments."
ogTitle: "Add cards to your GitHub profile README"
ogDescription: "The setup, a readme generator, copyable Markdown, and fixes for broken stats images."
ogImage: "https://stard.armanckeser.com/guides/img/top-four-card.jpg"
twitterCard: "summary_large_image"
order: 2
card: "Add cards to your GitHub profile README"
blurb: "Setup, a generator, and what to check when stats cards break."
h1: "Add cards to your GitHub profile README"
lede: "A profile README is the page at the top of your GitHub profile. Cards are images in that README that link somewhere. Here is the setup, a generator, and what to check when a card shows a broken image."
more:
  - ["/guides/github-wrapped-stars/", "GitHub Wrapped 2026"]
  - ["/guides/github-stars-to-markdown/", "stars to Markdown"]
  - ["/guides/organize-github-stars/", "organize your stars"]
jsonLd:
  - "{\"@context\":\"https://schema.org\",\"@type\":\"HowTo\",\"name\":\"Add cards to your GitHub profile README\",\"datePublished\":\"2026-11-30\",\"author\":{\"@type\":\"Person\",\"name\":\"Armanc Keser\",\"url\":\"https://github.com/armanckeser\"},\"step\":[{\"@type\":\"HowToStep\",\"name\":\"Create the profile repository\"},{\"@type\":\"HowToStep\",\"name\":\"Pick cards with a generator\"},{\"@type\":\"HowToStep\",\"name\":\"Paste the Markdown and commit\"}]}"
---
## 1. Create the profile repository

Create a public repository with the same name as your username, for example `octocat/octocat`, and add a `README.md`. GitHub shows that file on your profile.

## 2. Pick your cards

The [Stard profile composer](/compose) is a readme generator that starts from your username. Choose your top four repos, short reviews in your own words, and your Lists, and copy the generated Markdown. No sign-in.

<figure><img src="/guides/img/top-four-card.jpg" width="1000" height="463" alt="A top four card: build-your-own-x, awesome, public-apis and awesome-selfhosted with their star counts"><figcaption>A real top four card. Each poster is filled up to a line that follows how busy the repo was over the past year.</figcaption></figure>

A top four card is one line of Markdown:

```
[![My top four repos](https://stard.armanckeser.com/api/card/top4.svg?user=octocat&repos=astral-sh/uv,immich-app/immich,BurntSushi/ripgrep,sveltejs/svelte)](https://stard.armanckeser.com/?user=octocat)
```

Swap the `repos` list for any four public repos. Repos you leave out stay out; nothing is stored, since everything a card shows is in the card's address.

Also: a [Wrapped card for your 2026 in stars](/guides/github-wrapped-stars/).

## 3. Paste and commit

Paste the Markdown into `README.md`, commit, and open your profile. GitHub fetches images through its own proxy and keeps a copy, so a changed card can lag for a while.

## When a readme stats card breaks

The most common complaints about the popular stats cards are the same few errors. People wrote "github-readme-stats not working?", "Something went wrong! file an issue at https://tiny.one/readme-stats", "Maximum retries exceeded" and "API rate limit already exceeded".

- <b>Broken images everywhere at once:</b> the public `github-readme-stats.vercel.app` deployment was paused (`503 DEPLOYMENT_PAUSED`, [issue #4737](https://github.com/anuraghazra/github-readme-stats/issues/4737)). One host serving everyone is one point of failure. Move to a maintained instance or your own.
- <b>"Maximum retries exceeded" or a rate limit error:</b> the shared instance ran out of GitHub API quota. A self-hosted copy with your own token has its own quota.
- <b>Old numbers:</b> cards are cached. That project's stats card caches for 24 hours and its top languages card for 6 days; your own deployment can change `CACHE_SECONDS`.
- <b>Private work missing:</b> public instances only see public data. Private stats need your own deployment and your own token.
- <b>No third party at all:</b> a GitHub Action can write the card image into your repo on a schedule, so the README shows a file you own.

Stard's cards are hosted too, so the same rule applies: a hosted card is only as available as the host. The Wrapped card says in plain words on the image when GitHub is busy or unreachable.

<aside class="cta"><h2>Make your cards</h2><a class="button" href="/compose">Open the profile composer</a><a class="button alt" href="https://github.com/armanckeser/stard">Stard on GitHub</a></aside>

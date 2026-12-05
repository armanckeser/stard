---
title: "GitHub readme stats not working? Why the card is broken and what to use now · Stard"
description: "Your github-readme-stats card shows a broken image or an error? The public Vercel deployment is paused. Here are the working fixes: a maintained instance, a GitHub Action, or your own deployment."
ogTitle: "GitHub readme stats not working"
ogDescription: "Your github-readme-stats card shows a broken image or an error? The public Vercel deployment is paused. Here are the working fixes: a maintained instance, a GitHub Action, or your own deployment."
order: 8
card: "GitHub readme stats not working"
blurb: "Why the card is broken and three fixes."
h1: "GitHub readme stats not working"
answer: "The public host github-readme-stats.vercel.app is paused and returns 503, so the card breaks on every profile. Swap the host to <code>github-stats-extended.vercel.app</code> and keep the rest of the URL. For a card that never depends on someone else's server, generate the SVG with a GitHub Action."
lede: "Checked on 2026-12-02. Below: how to tell which problem you have, three fixes, and what each error message on the card means."
more:
  - ["/guides/github-profile-readme-cards/", "profile README cards"]
  - ["/guides/github-profile-readme-examples/", "profile README examples"]
jsonLd:
  - "{\"@context\":\"https://schema.org\",\"@type\":\"TechArticle\",\"headline\":\"GitHub readme stats not working\",\"datePublished\":\"2026-12-02\",\"dateModified\":\"2026-12-02\",\"image\":\"https://stard.armanckeser.com/guides/img/readme-stats-503-paused.webp\",\"author\":{\"@type\":\"Person\",\"name\":\"Armanc Keser\",\"url\":\"https://github.com/armanckeser\"},\"publisher\":{\"@type\":\"Organization\",\"name\":\"Stard\",\"url\":\"https://stard.armanckeser.com/\"}}"
  - "{\"@context\":\"https://schema.org\",\"@type\":\"FAQPage\",\"mainEntity\":[{\"@type\":\"Question\",\"name\":\"Why is my GitHub readme stats card not showing?\",\"acceptedAnswer\":{\"@type\":\"Answer\",\"text\":\"The public deployment at github-readme-stats.vercel.app is paused and answers 503 DEPLOYMENT_PAUSED, so every README that loads the card from that host shows a broken image. Change the host to github-stats-extended.vercel.app, or generate the card with a GitHub Action.\"}},{\"@type\":\"Question\",\"name\":\"What does Maximum retries exceeded mean?\",\"acceptedAnswer\":{\"@type\":\"Answer\",\"text\":\"The shared instance ran out of GitHub API quota. Use a different host, a GitHub Action, or your own deployment with your own token.\"}},{\"@type\":\"Question\",\"name\":\"Why does my stats card show old numbers?\",\"acceptedAnswer\":{\"@type\":\"Answer\",\"text\":\"The stats card is cached for 24 hours by default, the top languages card for 6 days, and GitHub's image proxy caches images too. Wait, add a throwaway query parameter to the image URL, or follow GitHub's steps for refreshing a cached image.\"}},{\"@type\":\"Question\",\"name\":\"Why are my private commits missing from the card?\",\"acceptedAnswer\":{\"@type\":\"Answer\",\"text\":\"Public instances count public repositories only. Private stats need your own deployment or a GitHub Action run with a personal access token.\"}},{\"@type\":\"Question\",\"name\":\"Why does the card say Could not resolve to a User?\",\"acceptedAnswer\":{\"@type\":\"Answer\",\"text\":\"The username is misspelled or belongs to an organization. The stats card works for user accounts only.\"}}]}"
---
<figure><img src="/guides/img/readme-stats-503-paused.webp" width="640" height="420" alt="Opening github-readme-stats.vercel.app shows a Vercel page: This Deployment is paused by the owner, 503 SERVICE_UNAVAILABLE, code DEPLOYMENT_PAUSED"><figcaption>Open the card URL in a browser tab. This page means the host is the problem, and nothing in your README needs fixing.</figcaption></figure>

## Find your problem first

Right-click the broken card on your profile, copy the image address and open the address in a new tab. What you see there tells you which fix to use:

- <b>"This Deployment is paused by the owner" (503):</b> the public host is off. Use fix 1 or 2.
- <b>A card with an error message:</b> the host works but your request failed. See [the error messages](#errors).
- <b>A correct card, but your profile shows an old one:</b> a cache. See [old numbers](#stale).

## What happened to the public instance

The project owner paused the shared Vercel deployment over traffic and cost ([issue #3851](https://github.com/anuraghazra/github-readme-stats/issues/3851), [#4737](https://github.com/anuraghazra/github-readme-stats/issues/4737)). The project's own README now calls the public instance "best-effort" and recommends a GitHub Action or self-hosting. The project still gets updates on GitHub.

## Fix 1: change one domain

[GitHub Stats Extended](https://github.com/stats-organization/github-stats-extended) is a maintained fork that aims to accept the same parameters. The fork README gives the migration as a one-line change:

```
- https://github-readme-stats.vercel.app/api?username=octocat&theme=radical
+ https://github-stats-extended.vercel.app/api?username=octocat&theme=radical
```

Do the same for `/api/top-langs` and `/api/pin` cards. We loaded the new host for octocat and got a working card back:

<figure class="small"><img src="/guides/img/github-stats-extended-card.webp" width="467" height="195" loading="lazy" alt="The Octocat's GitHub Stats card from github-stats-extended: 22.8k total stars earned, 8 PRs, 5 issues, rank B"><figcaption>The same card, served from github-stats-extended.vercel.app.</figcaption></figure>

The fork also has a [card wizard](https://github-stats-extended.vercel.app/frontend) that builds the URL for you. A shared host can go down again later. Fix 2 avoids that risk.

## Fix 2: a GitHub Action, no server

The [github-readme-stats action](https://github.com/stats-organization/github-readme-stats-action) draws the card inside your profile repo on a schedule and commits the SVG. Your README then points at a file you own. Create `.github/workflows/grs.yml` in the repo named after your username:

```
name: Update README cards
on:
  schedule:
    - cron: "0 3 * * *"
  workflow_dispatch:
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Generate stats card
        uses: readme-tools/github-readme-stats-action@v1
        with:
          card: stats
          options: username=${{ github.repository_owner }}&show_icons=true
          path: profile/stats.svg
          token: ${{ secrets.GITHUB_TOKEN }}
      - name: Commit cards
        run: |
          git config user.name "github-actions"
          git config user.email "github-actions@users.noreply.github.com"
          git add profile/*.svg
          git commit -m "Update README cards" || exit 0
          git push
```

Then embed the file with `![Stats](./profile/stats.svg)`. This workflow comes from the github-readme-stats README. Run the workflow once by hand from the Actions tab so the file exists before your README asks for the file.

Other actions in the same spirit: [lowlighter/metrics](https://github.com/lowlighter/metrics) (dozens of plugins) and [user-statistician](https://github.com/cicirello/user-statistician).

## Fix 3: your own Vercel deployment

Fork [anuraghazra/github-readme-stats](https://github.com/anuraghazra/github-readme-stats), import the fork into Vercel, and add a personal access token as the environment variable `PAT_1`. A classic token needs the `repo` and `read:user` scopes if you want private stats. Your instance gets a separate API quota, and you can set `CACHE_SECONDS` to refresh more often.

## The error messages, decoded

Every error card starts with "Something went wrong!" in bold. The cause sits in the two smaller lines below:

- <b>"Maximum retries exceeded":</b> the instance used up GitHub API quota ([#1471](https://github.com/anuraghazra/github-readme-stats/issues/1471)). Switch hosts or use the action.
- <b>"Please add an env variable called PAT\_1 with your GitHub API token in vercel":</b> your own deployment has no token. Add `PAT_1` in Vercel's environment settings and redeploy.
- <b>"Could not resolve to a User with the login of …":</b> a typo in `username=`, or an organization name. The stats card works for user accounts only.
- <b>"Please try again later":</b> GitHub's API returned an error to the card server. Reload in a few minutes; if the error stays, switch hosts.
- <b>"Missing params "username"":</b> the URL lost the query string, often from a stray space or an unescaped `&`.

## Old numbers on the card

Two caches sit between GitHub and your profile. The project caches the stats card for 24 hours and the top languages card for 6 days. GitHub also serves README images through a proxy (camo), which keeps a copy. To see fresh numbers sooner, add a throwaway parameter such as `&v=2` to the image URL, or follow GitHub's steps for [an image that changed recently and is not updating](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/about-anonymized-urls).

## Numbers that look wrong

- <b>Commits look low:</b> the card counts this year's commits by default. Add `&include_all_commits=true` for the total.
- <b>Private work is missing:</b> public instances see public repositories only. Use fix 2 with a personal token, or fix 3.
- <b>Top languages look off:</b> the card reads only your first 100 repositories and weighs by bytes of code. Hide a language with `&hide=html` or skip a repo with `&exclude_repo=name`.
- <b>Cards stack instead of sitting side by side:</b> Markdown images break onto new lines. Use HTML `<img height=200 align="center" src="…">` tags next to each other, as the project's README shows.

<section class="stard"><h2>Cards from your stars, with Stard</h2><p>Stard draws cards from the repos you starred: your top four repos, your Lists, short reviews and a Wrapped card for the year. The profile composer writes the README Markdown for you and shows a preview first.</p><figure><img src="/guides/img/stard-profile-composer.webp" width="1200" height="760" loading="lazy" alt="Stard's Profile README composer: a username field, sections for Character, Top four and Lists on the left, and a live README preview with a top four card on the right"><figcaption>The Stard profile composer, with sections on the left and the README preview on the right.</figcaption></figure><p>Stard is a hosted service too, so a Stard card stays up only as long as Stard does. The code is open source.</p><a class="button" href="https://github.com/armanckeser/stard">★ Star stard on GitHub</a><a class="button alt" href="/compose">Open the profile composer</a></section>

---
title: "GitHub star history: see a repo's stars over time · Stard"
description: "See any GitHub repo's star history as a chart with star-history.com, or count stars per month yourself with one gh command. Also: your own starring over time."
ogTitle: "GitHub star history"
ogDescription: "See any GitHub repo's star history as a chart with star-history.com, or count stars per month yourself with one gh command. Also: your own starring over time."
order: 10
card: "GitHub star history"
blurb: "A repo's stars over time, and your own."
h1: "GitHub star history"
answer: "For a chart, type the repo into <a href=\"https://www.star-history.com\">star-history.com</a>. For raw numbers, call GitHub's <code>stargazers/history</code> endpoint, which returns weekly star counts with a per-day breakdown for any public repo. The old stargazers list now returns 404 unless you maintain the repo."
lede: "Checked on 2026-12-02. Two questions share this name: how a repo gained stars over time, and how your own starring changed. Both are below."
more:
  - ["/guides/export-github-stars/", "export your stars"]
  - ["/guides/most-starred-github-repos-2026/", "most starred repos 2026"]
jsonLd:
  - "{\"@context\":\"https://schema.org\",\"@type\":\"TechArticle\",\"headline\":\"GitHub star history\",\"datePublished\":\"2026-12-02\",\"dateModified\":\"2026-12-28\",\"image\":\"https://stard.armanckeser.com/guides/img/star-history-uv-vs-pip.webp\",\"author\":{\"@type\":\"Person\",\"name\":\"Armanc Keser\",\"url\":\"https://github.com/armanckeser\"},\"publisher\":{\"@type\":\"Organization\",\"name\":\"Stard\",\"url\":\"https://stard.armanckeser.com/\"}}"
  - "{\"@context\":\"https://schema.org\",\"@type\":\"FAQPage\",\"mainEntity\":[{\"@type\":\"Question\",\"name\":\"How do I see the star history of a GitHub repo?\",\"acceptedAnswer\":{\"@type\":\"Answer\",\"text\":\"Type the repo into star-history.com for a chart, or call GitHub's stargazers/history API endpoint, which returns stars per week and per day for any public repo.\"}},{\"@type\":\"Question\",\"name\":\"Why does the stargazers API return 404?\",\"acceptedAnswer\":{\"@type\":\"Answer\",\"text\":\"Since GitHub's mid-2026 access changes, the list stargazers endpoint answers only for repository admins and collaborators. Use GET /repos/{owner}/{repo}/stargazers/history instead; the endpoint returns counts without user data.\"}},{\"@type\":\"Question\",\"name\":\"Can I chart a repo with more than 40,000 stars?\",\"acceptedAnswer\":{\"@type\":\"Answer\",\"text\":\"Yes. The old stargazers list stopped at page 400, or 40,000 stars. The stargazers/history endpoint groups stars by week, so the full curve is available for any size of repo.\"}},{\"@type\":\"Question\",\"name\":\"How do I add a star history chart to my README?\",\"acceptedAnswer\":{\"@type\":\"Answer\",\"text\":\"On star-history.com, chart your repo and use the embed option to copy the Markdown or HTML for a live chart image.\"}},{\"@type\":\"Question\",\"name\":\"What does a GitHub star mean?\",\"acceptedAnswer\":{\"@type\":\"Answer\",\"text\":\"A star is a public bookmark. Starring a repo saves the repo to your stars page and tells the maintainer you like the work. A star doesn't mean the person uses the code or that the project is still maintained.\"}}]}"
---
<figure><img src="/guides/img/star-history-uv-vs-pip.webp" width="880" height="520" alt="A star-history.com chart comparing astral-sh/uv and pypa/pip: pip climbs slowly from 2011 to about 10,000 stars, uv starts in 2024 and passes 90,000 by late 2026"><figcaption>uv against pip on star-history.com. Add several repos to compare growth on one chart.</figcaption></figure>

## A repo's stars over time, as a chart

1. Open [star-history.com](https://www.star-history.com) and type `owner/repo`.
2. Add more repos to compare them. <b>Align timeline</b> starts every line at day one, which helps when the repos launched years apart; <b>Log scale</b> helps when one repo dwarfs the rest.
3. Use <b>Image</b> or <b>CSV</b> below the chart to download, or <b>Link</b> to share.

To put a live chart in your README, follow star-history's [embed instructions](https://www.star-history.com/blog/how-to-use-github-star-history#how-to-embed-the-chart-in-your-readme). The project is open source: [star-history/star-history](https://github.com/star-history/star-history).

## A repo's stars per month, from the terminal

GitHub added [`GET /repos/{owner}/{repo}/stargazers/history`](https://docs.github.com/en/rest/activity/starring#get-repository-star-history) in September 2026. Each entry is one week with a `days` array starting on Sunday. This command turns the weeks into stars per month with the [GitHub CLI](https://cli.github.com/):

```
gh api "repos/armanckeser/stard/stargazers/history?per_page=30" --paginate \
  --jq '.[] | .week as $w | .days | to_entries[] | select(.value > 0)
        | "\(($w + .key*86400) | strftime("%Y-%m")) \(.value)"' \
  | awk '{n[$1]+=$2} END {for (m in n) print m, n[m]}' | sort
```

Run for stard on 2026-12-02, the command printed 52 stars in October 2026, 21 in November and 1 so far in December. For the total today: `gh api repos/OWNER/REPO/stargazers/count`.

## What does a GitHub star mean?

A star is a public bookmark. Starring a repo saves the repo to your stars page, so you can find the project again, and tells the maintainer you like the work. Many of GitHub's repository rankings also depend on star counts, per [GitHub's docs](https://docs.github.com/en/get-started/exploring-projects-on-github/saving-repositories-with-stars).

A star doesn't mean the person uses the code, or that anyone still maintains the project. File Browser had about 36,000 stars when the repo was archived. [Check for dead repos](/dead) before you trust a big number.

## Why your old script broke

- <b>404 on `/stargazers`:</b> in mid-2026 GitHub limited the list stargazers endpoint and the `/stargazers` page to repo admins and collaborators ([changelog](https://github.blog/changelog/2026-06-30-upcoming-access-restrictions-to-public-api-endpoints-and-ui-views/)). Scripts that read `starred_at` from other people's repos now fail. Switch to `stargazers/history`.
- <b>Charts flat after 40,000 stars:</b> the old list stopped at page 400 of 100 stargazers. Tools stitched the tail from samples. The weekly endpoint has no such cap, per [star-history's write-up](https://www.star-history.com/blog/new-github-star-history-api/).
- <b>Star history chart broken in a README:</b> star-history moved to the new endpoint in September 2026 ([write-up](https://www.star-history.com/blog/new-github-star-history-api/)), and charts that broke over the summer work again. If yours still fails, generate a fresh embed snippet from the site.

## Your own starring over time

The `star+json` header still works on your own stars, and adds the date of each one:

```
gh api -H "Accept: application/vnd.github.star+json" "user/starred?per_page=100" --paginate \
  --jq '.[].starred_at[:4]' | sort | uniq -c
```

That prints how many repos you starred each year. Change `[:4]` to `[:7]` for months. [Export every star with dates](/guides/export-github-stars/) covers JSON and CSV.

<section class="stard"><h2>Your year in stars, with Stard</h2><p>Stard Wrapped reads any public account's stars and draws the year as a deck: your star type, picks that took off after you starred them, your earliest call, and a player card.</p><figure><img src="/guides/img/wrapped-deck-simonw.jpg" width="1240" height="548" loading="lazy" alt="Stard Wrapped for simonw as four slides: The Archivist with 145 stars in 2026, 3 picks that passed 10k stars after simonw starred them, ahead of 95.6% of cactus-compute/cactus stargazers, and an Epic player card"><figcaption>simonw's 2026 in stars on Stard Wrapped.</figcaption></figure><a class="button" href="https://github.com/armanckeser/stard">★ Star stard on GitHub</a><a class="button alt" href="/wrapped">Open Wrapped</a></section>

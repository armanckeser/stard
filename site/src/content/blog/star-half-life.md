---
title: "Six days: how fast a viral repo cools off · Stard"
description: "For 420 GitHub repos created in 2026 that passed 10,000 stars, the median time from peak daily stars to half that rate was six days."
ogTitle: "Six days: how fast a viral repo cools off"
ogDescription: "420 repos from 2026 with 10,000+ stars. Half the daily stars were gone six days after the peak."
ogImage: "https://stard.armanckeser.com/blog/star-half-life/og.png"
twitterCard: "summary_large_image"
h1: "Six days: how fast a viral repo cools off"
sub: "420 GitHub repos from 2026 passed 10,000 stars. Half of their daily stars were gone six days after the peak."
byline: "Dec 4, 2026 · 4 min read · Data from GitHub"
card: "420 repos from 2026 with 10,000+ stars. Half the daily stars were gone six days after the peak."
order: 1
jsonLd:
  - "{\"@context\":\"https://schema.org\",\"@type\":\"Article\",\"headline\":\"Six days: how fast a viral repo cools off\",\"datePublished\":\"2026-12-04\",\"dateModified\":\"2026-12-04\",\"image\":\"https://stard.armanckeser.com/blog/star-half-life/og.png\",\"author\":{\"@type\":\"Organization\",\"name\":\"stard\",\"url\":\"https://stard.armanckeser.com/\"},\"publisher\":{\"@type\":\"Organization\",\"name\":\"stard\",\"url\":\"https://stard.armanckeser.com/\"}}"
---
Of all the repos created on GitHub in 2026, 420 already have more than 10,000 stars. We pulled the daily star counts for every one of them and asked one question: once a repo peaks, how long until the daily stars drop to half? For the median repo, six days.

<figure class="fig" id="curve"><p class="cap">Median daily stars of 420 repos, as a share of each repo's own peak. 7-day average; day 0 is the peak.</p><p class="title">Stars climb for a week, then take two months to fade</p><div class="plot"></div></figure>

The fall is slower than the climb. A week before the peak the median repo gets 8% of the peak rate. Six days after, 42%. A month after, 13%. Two months on, the median repo is back to 8%, the same rate as a week before the peak.

<figure class="fig" id="half"><p class="cap">Days from each repo's peak until the 7-day average first fell below half the peak. Tap a bar to list the repos in that bar.</p><p class="title">243 of 420 repos halved in four to seven days</p><div class="plot"></div></figure>

Most repos fall fast. 58 halved in three days or less. [deepseek-ai/DeepInfer](/repo/deepseek-ai/DeepInfer) averaged 3,290 stars a day around October 23, a week after launch, and was below half that rate one day later. Only 32 repos took more than two weeks, and 13 that peaked since late October have not halved yet.

<figure class="fig" id="size"><p class="cap">Total stars on December 4 for each repo, grouped by days to halve. Log scale; the tick marks the group median.</p><p class="title">Repos that cool slowly end up bigger</p><div class="plot"></div></figure>

A slow fall goes with a bigger repo. The 32 repos that took more than two weeks to halve have a median of 24,515 stars. Repos that halved within three days have 14,470. Each slower group has a higher median than the one before.

<figure class="fig" id="slow"><p class="cap">The ten repos that took longest to halve, in days. Hover or tap a bar for total stars.</p><p class="title">rtk-ai/rtk stayed above half the peak rate for 46 days</p><div class="plot"></div></figure>

[rtk-ai/rtk](/repo/rtk-ai/rtk), a Rust CLI that cuts the tokens an agent spends on common dev commands, took 46 days to halve and now has 88,829 stars. [yetone/magpie](/repo/yetone/magpie) took 37 days and has 45,766. [herdrdev/herdr](/repo/herdrdev/herdr) took 28 and has 54,261.

## What this means if you launch a repo

For a typical repo here, half the daily stars are gone a week after the peak. Whatever the README and install command say that week is what most of the stargazers saw.

<aside class="banner aside"><p>If you star repos during their launch week and lose track of them, <a href="/">stard</a> sorts your stars into lists and flags the repos that stopped getting pushes.</p></aside>

<p class="methods"><strong>Method.</strong> GitHub search for <code>created:2026-01-01..2026-12-31 stars:&gt;10000</code> on December 4, 2026 returned 420 repos. For each repo we read the <code>stargazers/history</code> endpoint, which gives stars per day for current stargazers, so a star removed later is missing. Daily counts were smoothed with a 7-day centered average before finding the peak; without smoothing, single-day spikes dominate. Half-life is the days from the peak until the average first drops below half the peak. The set only holds repos that reached 10,000 stars, so repos that spiked and stopped short are missing. Data: <a href="data.json">data.json</a>.</p>

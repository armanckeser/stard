---
title: "Which self-hosted apps grew in 2026 · Stard"
description: "Stars gained in 2026 by 115 self-hosted apps that replace paid products. n8n added 52,726; Vikunja more than doubled; Parse Server added 1%."
ogTitle: "Which self-hosted apps grew in 2026"
ogDescription: "115 self-hosted apps gained 531,652 GitHub stars in 2026. n8n added the most; Vikunja more than doubled."
ogImage: "https://stard.armanckeser.com/blog/self-hosted-2026/og.png"
twitterCard: "summary_large_image"
h1: "Which self-hosted apps grew in 2026"
sub: "115 self-hosted apps that replace a paid product, and the stars each one gained between January 1 and December 6."
byline: "Dec 9, 2026 · 4 min read · Data from GitHub"
card: "115 self-hosted apps gained 531,652 stars in 2026. n8n added the most; Vikunja more than doubled."
order: 0
jsonLd:
  - "{\"@context\":\"https://schema.org\",\"@type\":\"Article\",\"headline\":\"Which self-hosted apps grew in 2026\",\"datePublished\":\"2026-12-09\",\"dateModified\":\"2026-12-09\",\"image\":\"https://stard.armanckeser.com/blog/self-hosted-2026/og.png\",\"author\":{\"@type\":\"Organization\",\"name\":\"stard\",\"url\":\"https://stard.armanckeser.com/\"},\"publisher\":{\"@type\":\"Organization\",\"name\":\"stard\",\"url\":\"https://stard.armanckeser.com/\"}}"
---
Stard tracks 115 live, self-hosted apps that replace a paid product, from n8n for Zapier to Jellyfin for Spotify. Together they gained 531,652 GitHub stars in 2026. The median app with 1,000+ stars on January 1 grew 15%.

<aside class="banner aside"><p>These numbers come from <a href="/">stard</a>, which sorts your stars into lists and flags dead repos. Type your GitHub username at <a href="/">stard.armanckeser.com</a>, or run <code>npx github-stars-organizer</code> to sort your own stars into lists.</p></aside>

## When each app grew

<figure class="fig" id="heat"><p class="cap">Stars per week in 2026 for the 20 apps that gained the most. Each row is scaled to that app's own busiest week. Tap a row to open the repo.</p><p class="title">n8n grew all year; DocuSeal grew in one week</p><div class="plot"></div></figure>

[n8n](/repo/n8n-io/n8n) added 52,726 stars, the most of any app here, at about 1,000 a week all year. [Immich](/repo/immich-app/immich) came next with 34,544. Most rows stay lit from January to December.

[DocuSeal](/repo/docusealco/docuseal) is the exception: 3,976 stars in the week of May 3, almost half of the 8,385 the app gained all year. [Coolify](/repo/coollabsio/coolify) went the other way and sped up late, with 6,872 stars in the last 13 weeks against 3,659 from January to March.

## Who grew fast and who stood still

<figure class="fig" id="slope"><p class="cap">Stars on January 1 (gray dot) and December 6 (gold dot), log scale. Top: the six fastest growers that started with 1,000+ stars. Bottom: the six slowest that started with 10,000+.</p><p class="title">Vikunja more than doubled; Parse Server barely moved</p><div class="plot"></div></figure>

The fastest growth came from small and mid-size apps. [Vikunja](/repo/go-vikunja/vikunja), a to-do app, went from 2,870 to 6,317 stars (+120%). [OpenBao](/repo/openbao/openbao) grew 87%, [Baserow](/repo/baserow/baserow) 81% and [Donetick](/repo/donetick/donetick) 79%.

Of 74 apps with 10,000+ stars on January 1, 23 grew less than 10%. [Parse Server](/repo/parse-community/parse-server) went from 21,135 stars to 21,402 (1%), and [Hasura](/repo/hasura/graphql-engine) gained 2%. Parse Server still ships: 791 commits in the last 12 months.

## Two head-to-heads

<figure class="fig" id="pairs"><p class="cap">Stars per week in 2026, on one shared scale. Left, gold: the newer app. Right, gray: the older app for the same job.</p><p class="title">New Heroku replacements and OpenBao took the stars</p><div class="plot"></div></figure>

For running apps on your own server, Coolify and [Dokploy](/repo/Dokploy/dokploy) each gained about 40% this year. [Dokku](/repo/dokku/dokku) gained 3% and [CapRover](/repo/caprover/caprover) 5%, even though Dokku made 2,217 commits in the last 12 months.

OpenBao started after HashiCorp moved Vault to the Business Source License in 2023. From January to March, Vault got 1,662 stars and OpenBao 585. In the last 13 weeks OpenBao got 2,229 and Vault 495.

## Check your own stars

If you starred a few of these over the years, some have probably gone quiet. <a href="/organize">Stard</a> shows which repos in your stars still get commits, and suggests a live replacement for each dead repo.

<p class="methods"><strong>Method.</strong> The apps are every pick on stard's <a href="/alternatives/">alternatives pages</a> that runs on your own server, minus archived repos: 115 repos. Stars gained in 2026 is the sum of GitHub's weekly <code>stargazers/history</code> counts from the week of January 1 to December 6, 2026. That endpoint counts current stargazers only, so a star removed later is missing. Stars on January 1 is today's count minus the 2026 gain. Read on December 9, 2026. Data: <a href="data.json">data.json</a>.</p>

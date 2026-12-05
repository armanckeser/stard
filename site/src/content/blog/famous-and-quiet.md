---
title: "Famous and quiet: 10k-star repos nobody pushes to · Stard"
description: "48 of the 420 GitHub repos created in 2026 with 10,000+ stars have had no push in 60 days. Together they still gained 81,087 stars in the last month."
ogTitle: "Famous and quiet: 10k-star repos nobody pushes to"
ogDescription: "48 of 420 big 2026 repos have had no push in 60 days, and still gained 81,087 stars last month."
ogImage: "https://stard.armanckeser.com/blog/famous-and-quiet/og.png"
twitterCard: "summary_large_image"
h1: "Famous and quiet: 10k-star repos nobody pushes to"
sub: "48 of 2026's biggest new repos have had no push in two months. People starred them 81,087 more times last month anyway."
byline: "Dec 4, 2026 · 4 min read · Data from GitHub"
card: "48 of the 420 have had no push in 60 days, and still gained 81,087 stars last month."
order: 2
jsonLd:
  - "{\"@context\":\"https://schema.org\",\"@type\":\"Article\",\"headline\":\"Famous and quiet: 10k-star repos nobody pushes to\",\"datePublished\":\"2026-12-04\",\"dateModified\":\"2026-12-04\",\"image\":\"https://stard.armanckeser.com/blog/famous-and-quiet/og.png\",\"author\":{\"@type\":\"Organization\",\"name\":\"stard\",\"url\":\"https://stard.armanckeser.com/\"},\"publisher\":{\"@type\":\"Organization\",\"name\":\"stard\",\"url\":\"https://stard.armanckeser.com/\"}}"
---
Of the 420 repos created on GitHub in 2026 that passed 10,000 stars, 48 have not had a push in 60 days or more, and 33 of those in 90 days or more. People keep starring them anyway: between November 4 and December 3 the 48 quiet repos gained 81,087 stars.

<figure class="fig" id="quiet"><p class="cap">Days since the last push on December 4, for 420 repos with 10,000+ stars created in 2026. Tap a bar to list the repos in that bar.</p><p class="title">48 repos have gone 60 days or more without a push</p><div class="plot"></div></figure>

Most big repos are still busy: 306 got a push in the last week. The quiet repos sit in a long tail, and 14 have gone more than half a year. [karpathy/autoresearch](/repo/karpathy/autoresearch) has gone 253 days, since March 26.

<figure class="fig" id="scatter"><p class="cap">Each dot is a repo. Days since the last push against stars gained November 4 to December 3, log scale. Shaded: 60+ days quiet.</p><p class="title">Quiet repos still pull thousands of stars a month</p><div class="plot"></div></figure>

Going quiet does not stop the stars. [multica-ai/andrej-karpathy-skills](/repo/multica-ai/andrej-karpathy-skills) is a single CLAUDE.md file with 238,576 stars and no push since April 20, and 9,895 people starred the repo in the last 30 days. A one-file skill has little left to push. autoresearch has 101,177 stars, 2,019 of them from the last month.

<figure class="fig" id="top"><p class="cap">Stars gained in the last 30 days by the ten busiest quiet repos. Hover or tap a bar for days since the last push.</p><p class="title">cloudflare/security-audit-skill gained 24,078 stars with no push in 80 days</p><div class="plot"></div></figure>

[cloudflare/security-audit-skill](/repo/cloudflare/security-audit-skill) gained more stars last month than any other quiet repo, and only 10 of all 420 gained more. Six of the ten busiest quiet repos are agent skills. Taken together the 48 quiet repos got 4% of the stars that all 420 gained last month.

<figure class="fig" id="kinds"><p class="cap">Share of each kind of repo with no push in 60+ days. Hover or tap a bar for the counts.</p><p class="title">Awesome lists go quiet most often, MCP repos almost never</p><div class="plot"></div></figure>

Lists go quiet the most: 5 of the 24 awesome lists and prompt collections have had no push in 60 days. Skills and AI tools sit near the overall rate, 15 of 117 and 20 of 155. Only 1 of the 39 repos that mention MCP has gone quiet.

Only one of the 420 is archived: [esengine/DeepSeek-Reasonix](/repo/esengine/DeepSeek-Reasonix), which got a last push 22 days ago. None of the 117 skill repos is archived, so nothing on the repo page warns you that a skill has gone quiet.

<aside class="banner aside"><p>To see which of your own stars went quiet, <a href="/">stard</a> shows the last push and an archived badge next to every repo you starred, and sorts by either.</p></aside>

<p class="methods"><strong>Method.</strong> GitHub search for <code>created:2026-01-01..2026-12-31 stars:&gt;10000</code> on December 4, 2026 returned 420 repos. Star counts per day come from the <code>stargazers/history</code> endpoint, which counts current stargazers only. "Last push" is the <code>pushed_at</code> field on December 4. The kind of repo comes from matching words in the name, description and topics (awesome, skill, MCP, agent and similar), checked by eye but not by hand for every repo. Data: <a href="data.json">data.json</a>.</p>

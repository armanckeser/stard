---
title: "How long until a GitHub repo is found · Stard"
description: "Of 252 GitHub repos created January to April 2026 that passed 10,000 stars, 116 had their best week more than two months after launch."
ogTitle: "How long until a GitHub repo is found"
ogDescription: "116 of 252 big repos from early 2026 had their best week more than two months after launch."
ogImage: "https://stard.armanckeser.com/blog/how-long-until-found/og.png"
twitterCard: "summary_large_image"
h1: "How long until a GitHub repo is found"
sub: "Of the big repos from early 2026, nearly half had their best week more than two months after the first commit."
byline: "Dec 4, 2026 · 4 min read · Data from GitHub"
card: "116 of 252 big repos from early 2026 had their best week more than two months after launch."
order: 3
jsonLd:
  - "{\"@context\":\"https://schema.org\",\"@type\":\"Article\",\"headline\":\"How long until a GitHub repo is found\",\"datePublished\":\"2026-12-04\",\"dateModified\":\"2026-12-04\",\"image\":\"https://stard.armanckeser.com/blog/how-long-until-found/og.png\",\"author\":{\"@type\":\"Organization\",\"name\":\"stard\",\"url\":\"https://stard.armanckeser.com/\"},\"publisher\":{\"@type\":\"Organization\",\"name\":\"stard\",\"url\":\"https://stard.armanckeser.com/\"}}"
---
Many repos with 10,000 stars had their best week months after they were created. We looked at the 252 repos created on GitHub between January and April 2026 that have passed 10,000 stars. Their best week came a median of 39 days after creation, and for 116 of them the best week came more than two months later.

<figure class="fig" id="found"><p class="cap">Days from repo creation to the best week of stars, for 252 repos created January to April 2026 with 10,000+ stars. Tap a bar to list the repos in that bar.</p><p class="title">116 of 252 repos peaked more than two months after creation</p><div class="tabs" role="group" aria-label="Kind of repo"></div><div class="plot"></div></figure>

Instant hits are the minority. 47 of the 252 peaked within two days of creation, among them [karpathy/autoresearch](/repo/karpathy/autoresearch), [openai/codex-plugin-cc](/repo/openai/codex-plugin-cc), [NVIDIA/NemoClaw](/repo/NVIDIA/NemoClaw) and four vercel-labs repos. 35 peaked more than 180 days after creation.

<figure class="fig" id="paths"><p class="cap">Created (gray) to best week (gold) for six repos, 2026.</p><p class="title">Some of the biggest repos waited most of a year</p><div class="plot"></div></figure>

[morluto/rea](/repo/morluto/rea) is the extreme case. Created April 14, the repo took 173 days to reach 1,000 stars. Eight days later rea was averaging 34,863 stars a day, and the count now stands at 489,702. [pingdotgg/t3code](/repo/pingdotgg/t3code) was created February 8 and had the best week 268 days later, in early November. [stablyai/orca](/repo/stablyai/orca), created March 17, peaked 262 days later.

<figure class="fig" id="first"><p class="cap">Each dot is a repo created January to April. Days to reach 1,000 stars against days to the best week. Gold: best week more than 60 days in.</p><p class="title">Late peakers took a median of 36 days to reach 1,000 stars, early peakers 4</p><div class="plot"></div></figure>

A late best week usually follows a slow start. Repos that peaked after day 60 took a median of 36 days to reach 1,000 stars; repos that peaked sooner took 4. The rule has plenty of exceptions: 51 of the 116 late peakers, t3code and orca among them, crossed 1,000 within a month and kept growing toward a later peak.

<figure class="fig" id="kinds"><p class="cap">Days from creation to the best week for all 420 repos from 2026, by kind. Each dot is a repo; the tick marks the median.</p><p class="title">Repos that mention MCP waited longest</p><div class="plot"></div></figure>

Across all 420 repos, the 39 that mention MCP in the description or topics peaked a median of 87 days after creation. Agent skills took 29 days, other AI tools 24, and repos outside AI 16. The MCP group is mostly agent runtimes, gateways and harnesses such as [vercel-labs/agent-desktop](/repo/vercel-labs/agent-desktop) (257 days) and [headroomlabs-ai/headroom](/repo/headroomlabs-ai/headroom) (164 days).

## What this means for a quiet launch

Half of the early-2026 repos that reached 10,000 stars took more than five weeks to have their best week. Repos that never got there are missing from this data, so the data cannot say how many quiet launches stayed quiet.

<aside class="banner aside"><p>If you star repos early, <a href="/">stard</a> sorts them into lists so you can get back to them.</p></aside>

<p class="methods"><strong>Method.</strong> GitHub search for <code>created:2026-01-01..2026-12-31 stars:&gt;10000</code> on December 4, 2026 returned 420 repos. Star counts per day come from the <code>stargazers/history</code> endpoint, which counts current stargazers only. The best week is the highest 7-day centered average of daily stars. The headline numbers use only the 252 repos created January to April, because a repo created in October has had no chance to peak eight months later. The kind of repo comes from matching words in the name, description and topics. Data: <a href="data.json">data.json</a>.</p>

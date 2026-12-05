---
title: "Most starred GitHub repos of 2026, and of all time · Stard"
description: "The most starred GitHub repos created in 2026 and the most starred of all time, from GitHub search on 2026-12-02, plus the one search query that keeps the list current."
ogTitle: "Most starred GitHub repos of 2026"
ogDescription: "The most starred GitHub repos created in 2026 and the most starred of all time, from GitHub search on 2026-12-02, plus the one search query that keeps the list current."
order: 11
card: "Most starred GitHub repos of 2026"
blurb: "This year's top repos and all-time leaders."
h1: "Most starred GitHub repos of 2026"
lede: "Read from GitHub search on 2026-12-02. Star counts move daily, so the query at the bottom gives you the current list."
more:
  - ["/guides/github-star-history/", "star history"]
  - ["/guides/organize-github-stars/", "organize your stars"]
jsonLd:
  - "{\"@context\":\"https://schema.org\",\"@type\":\"TechArticle\",\"headline\":\"Most starred GitHub repos of 2026\",\"datePublished\":\"2026-12-02\",\"author\":{\"@type\":\"Person\",\"name\":\"Armanc Keser\",\"url\":\"https://github.com/armanckeser\"},\"publisher\":{\"@type\":\"Organization\",\"name\":\"Stard\",\"url\":\"https://stard.armanckeser.com/\"}}"
---
## Created in 2026

1. [morluto/rea](https://github.com/morluto/rea), 487K stars: reverse engineer apps with agents
2. [mattpocock/skills](https://github.com/mattpocock/skills), 337K: agent skills
3. [affaan-m/ECC](https://github.com/affaan-m/ECC), 315K: agent harness optimization
4. [deepseek-ai/deepseek-harness](https://github.com/deepseek-ai/deepseek-harness), 290K
5. [multica-ai/andrej-karpathy-skills](https://github.com/multica-ai/andrej-karpathy-skills), 238K: one CLAUDE.md for Claude Code

Almost every repo in this year's top ten is an agent tool.

## Of all time

1. [codecrafters-io/build-your-own-x](https://github.com/codecrafters-io/build-your-own-x), 567K
2. [sindresorhus/awesome](https://github.com/sindresorhus/awesome), 546K
3. [public-apis/public-apis](https://github.com/public-apis/public-apis), 503K
4. [morluto/rea](https://github.com/morluto/rea), 487K
5. [freeCodeCamp/freeCodeCamp](https://github.com/freeCodeCamp/freeCodeCamp), 460K

Stard keeps a page for each of the top 100 at [stard.armanckeser.com/repo](/repo), with the repo's card.

## Keep the list current

```
gh api "search/repositories?q=created:>=2026-01-01&sort=stars&per_page=10" \
  --jq '.items[] | "\(.stargazers_count) \(.full_name)"'
```

<aside class="cta"><h2>See which of these you starred</h2><a class="button" href="/">Open Stard</a><a class="button alt" href="https://github.com/armanckeser/stard">Stard on GitHub</a></aside>

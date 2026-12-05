---
title: "Turn your GitHub stars into a Markdown list, awesome-list style · Stard"
description: "Turn every repo you starred into a Markdown list with one GitHub CLI command, grouped by language, or into image cards for your GitHub profile README."
ogTitle: "Your GitHub stars as a Markdown list"
ogDescription: "One command for a flat list, one for a list grouped by language, and cards for your profile README."
order: 7
card: "Your GitHub stars as a Markdown list"
blurb: "Flat, by language, by List, or as profile README cards."
h1: "Your GitHub stars as a Markdown list"
lede: "An awesome list of your own, built from what you already starred. Each command needs the <a href=\"https://cli.github.com/\">GitHub CLI</a>, logged in."
more:
  - ["/guides/export-github-stars/", "export your stars"]
  - ["/guides/organize-github-stars/", "organize your stars"]
  - ["/guides/github-star-lists-limit/", "the 32-List limit"]
jsonLd:
  - "{\"@context\":\"https://schema.org\",\"@type\":\"TechArticle\",\"headline\":\"Turn your GitHub stars into a Markdown list, awesome-list style\",\"datePublished\":\"2026-11-29\",\"author\":{\"@type\":\"Person\",\"name\":\"Armanc Keser\",\"url\":\"https://github.com/armanckeser\"},\"publisher\":{\"@type\":\"Organization\",\"name\":\"Stard\",\"url\":\"https://stard.armanckeser.com/\"}}"
---
## A flat list

```
gh api "user/starred?per_page=100" --paginate \
  --jq '.[] | "- [\(.full_name)](\(.html_url)): \(.description // "")"' > stars.md
```

Newest stars come first. For someone else's public stars, swap `user/starred` for `users/<name>/starred`.

## Grouped by language

```
gh api "user/starred?per_page=100" --paginate \
  --jq '.[] | "\(.language // "Other")\t- [\(.full_name)](\(.html_url))"' \
  | sort | awk -F'\t' '$1!=last{print "\n## "$1; last=$1} {print $2}' > stars.md
```

Each language gets a `##` heading, ready for a README.

## Grouped by your Lists

```
gh api graphql -f query='{ viewer { lists(first: 32) { nodes { name items(first: 100) { nodes { ... on Repository { nameWithOwner url } } } } } } }' \
  --jq '.data.viewer.lists.nodes[] | "\n## \(.name)", (.items.nodes[] | "- [\(.nameWithOwner)](\(.url))")' > lists.md
```

## Cards for your profile README

Plain links are fine for notes. For your GitHub profile, Stard draws your top four repos, short reviews and your Lists as image cards, and hands you the Markdown to paste into your profile README. Any username, no sign-in.

<aside class="cta"><h2>Make your profile cards</h2><a class="button" href="/compose">Open the profile composer</a><a class="button alt" href="https://github.com/armanckeser/stard">Stard on GitHub</a></aside>

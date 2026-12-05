---
title: "How to export your GitHub stars to JSON or CSV, with dates and Lists · Stard"
description: "Export every repo you starred on GitHub with one command: JSON with the date you starred each repo, CSV for a spreadsheet, and your star Lists through GraphQL."
ogTitle: "Export your GitHub stars: JSON, CSV and Lists"
ogDescription: "One GitHub CLI command per format, plus a backup that keeps your tags, notes and ratings."
order: 5
card: "Export your GitHub stars"
blurb: "JSON with dates, CSV, and your Lists."
h1: "Export your GitHub stars"
lede: "GitHub has no export button for stars, but the API has everything. Each command below needs the <a href=\"https://cli.github.com/\">GitHub CLI</a>, logged in with <code>gh auth login</code>."
more:
  - ["/guides/github-stars-to-markdown/", "stars to Markdown"]
  - ["/guides/find-dead-repos-in-github-stars/", "find dead repos"]
  - ["/guides/github-star-lists-limit/", "the 32-List limit"]
jsonLd:
  - "{\"@context\":\"https://schema.org\",\"@type\":\"TechArticle\",\"headline\":\"How to export your GitHub stars to JSON or CSV, with dates and Lists\",\"datePublished\":\"2026-11-29\",\"author\":{\"@type\":\"Person\",\"name\":\"Armanc Keser\",\"url\":\"https://github.com/armanckeser\"},\"publisher\":{\"@type\":\"Organization\",\"name\":\"Stard\",\"url\":\"https://stard.armanckeser.com/\"}}"
---
## JSON, with the date you starred each repo

```
gh api -H "Accept: application/vnd.github.star+json" \
  "user/starred?per_page=100" --paginate > stars.json
```

The `star+json` header adds `starred_at` to each entry. `--paginate` follows every page, 100 repos at a time. For someone else's public stars, swap `user/starred` for `users/<name>/starred`.

## CSV for a spreadsheet

```
gh api "user/starred?per_page=100" --paginate \
  --jq '.[] | [.full_name, .html_url, .stargazers_count, .language] | @csv' > stars.csv
```

Add any field from the repo object to the list: `.description`, `.pushed_at`, `.archived`, `.topics`.

## Your Lists too

The REST API has no Lists. GraphQL does:

```
gh api graphql -f query='{ viewer { lists(first: 32) { nodes { name items(first: 100) { nodes { ... on Repository { nameWithOwner } } } } } } }' > lists.json
```

That covers the first 100 repos of each List; a bigger List needs a second page with `after:`.

## Everything in one file, tags and notes included

Stard, a free and open-source organizer for GitHub stars, keeps a backup file with your stars, your Lists, and the tags, notes and 1–5 ratings you add in Stard. Run Stard on your machine, open <b>Backups</b> and press <b>Download</b>. The same file restores into Stard later.

<aside class="cta"><h2>Keep your stars organized after the export</h2><pre><code>npx github-stars-organizer</code></pre><a class="button" href="/organize">Open the organizer demo</a><a class="button alt" href="https://github.com/armanckeser/stard">Stard on GitHub</a></aside>

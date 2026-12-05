---
title: "GitHub star Lists limit: why you can't make more than 32 Lists · Stard"
description: "GitHub caps every account at 32 star Lists, on free and paid plans. How to organize hundreds of stars anyway: broad Lists, plus tags, notes and ratings."
ogTitle: "GitHub caps star Lists at 32. Here is how to work with the cap"
ogDescription: "Broad Lists for the jobs you do, tags for everything else, and the dead repos cleared out first."
order: 3
card: "GitHub caps star Lists at 32"
blurb: "Why, and how to organize hundreds of stars inside the cap."
h1: "GitHub caps star Lists at 32"
lede: "Every GitHub account can make at most 32 Lists of starred repos, on free and paid plans alike. Once you hit 32, GitHub won't let you make another."
more:
  - ["/guides/organize-github-stars/", "organize your stars"]
  - ["/guides/export-github-stars/", "export your stars"]
  - ["/guides/github-stars-to-markdown/", "stars to Markdown"]
jsonLd:
  - "{\"@context\":\"https://schema.org\",\"@type\":\"TechArticle\",\"headline\":\"GitHub star Lists limit: why you can't make more than 32 Lists\",\"datePublished\":\"2026-11-29\",\"author\":{\"@type\":\"Person\",\"name\":\"Armanc Keser\",\"url\":\"https://github.com/armanckeser\"},\"publisher\":{\"@type\":\"Organization\",\"name\":\"Stard\",\"url\":\"https://stard.armanckeser.com/\"}}"
---
People have asked GitHub to raise the cap for years, in community threads [#8633](https://github.com/orgs/community/discussions/8633), [#65827](https://github.com/orgs/community/discussions/65827) and [#113251](https://github.com/orgs/community/discussions/113251). One reply in #8633 says 32 is the most the Lists page can handle without a redesign. So plan for 32.

## Work with the cap

- <b>Make each List a job you do.</b> "Run your server", "Build with AI", "Design and UI". A List per job stays useful at 500 stars; a List per topic runs out at 32.
- <b>Put the detail in tags.</b> Tags cost nothing, so `postgres`, `cli` or `try later` can cut across every List.
- <b>Clear out dead repos first.</b> Archived and abandoned repos take room you'd rather give to tools you use. [Find the dead repos in your stars](/guides/find-dead-repos-in-github-stars/).
- <b>Merge Lists you never open.</b> If two Lists hold the same kind of repo, one List with two tags does the same job and frees a slot.

## See how many Lists you have

With the [GitHub CLI](https://cli.github.com/) logged in, this prints each List and how many repos the List holds (up to 100 per List):

```
gh api graphql -f query='{ viewer { lists(first: 32) { nodes { name items(first: 100) { nodes { ... on Repository { nameWithOwner } } } } } } }' \
  --jq '.data.viewer.lists.nodes[] | "\(.name): \(.items.nodes | length)"'
```

## Lists plus tags in Stard

Stard is a free, open-source organizer for GitHub stars. Stard syncs with your GitHub Lists, so the 32-List cap still applies, and adds tags, notes and 1–5 ratings on top, with no cap on tags. When you import from Astral, Stard shows how many List slots you have left before anything is written.

<aside class="cta"><h2>Sort your stars into Lists and tags</h2><p>Try the organizer with any GitHub username in the browser, or run Stard on your machine with one command:</p><pre><code>npx github-stars-organizer</code></pre><a class="button" href="/organize">Open the organizer demo</a><a class="button alt" href="https://github.com/armanckeser/stard">Stard on GitHub</a></aside>

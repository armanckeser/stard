---
title: "GitHub star Lists not working? Fixes for the common problems · Stard"
description: "Can't add a repo to a GitHub star List, the Lists menu is empty, or a repo drops out after a refresh? The causes people report, and what to try."
ogTitle: "GitHub star Lists not working"
ogDescription: "Can't add a repo to a GitHub star List, the Lists menu is empty, or a repo drops out after a refresh? The causes people report, and what to try."
order: 12
card: "GitHub star Lists not working"
blurb: "Common problems and fixes."
h1: "GitHub star Lists not working"
lede: "Star Lists are GitHub's way to group starred repos. The common problems and what to try:"
more:
  - ["/guides/github-star-lists-limit/", "the 32-List limit"]
  - ["/guides/organize-github-stars/", "organize your stars"]
jsonLd:
  - "{\"@context\":\"https://schema.org\",\"@type\":\"TechArticle\",\"headline\":\"GitHub star Lists not working\",\"datePublished\":\"2026-12-02\",\"author\":{\"@type\":\"Person\",\"name\":\"Armanc Keser\",\"url\":\"https://github.com/armanckeser\"},\"publisher\":{\"@type\":\"Organization\",\"name\":\"Stard\",\"url\":\"https://stard.armanckeser.com/\"}}"
---
## You can't create another List

GitHub caps every account at 32 Lists. At 32, the create button stops working. [The 32-List limit](/guides/github-star-lists-limit/) covers how to work inside the cap.

## A repo drops out of a List after a refresh

People report adding a repo, seeing the repo in the List, then losing the repo on refresh ([discussion #179431](https://github.com/orgs/community/discussions/179431)). Add the repo again from the repo page's star menu, and check the List page after a minute.

## The Lists menu is empty or won't load

The toast shows but the section for picking a List is empty ([#179419](https://github.com/orgs/community/discussions/179419)). Reload, or open the repo in a new tab and use the star menu there.

## No Lists menu on mobile

The star button's Lists dropdown is missing on mobile ([#203776](https://github.com/orgs/community/discussions/203776)). Use the desktop site, or sort from another tool.

## Sorting from outside GitHub

The GraphQL API can add repos to Lists without the web menu. Stard uses that API: you sort stars into your GitHub Lists in one view, and every change syncs back. Stard's browser demo keeps changes in the tab; the version you run with `npx github-stars-organizer` writes to GitHub.

<aside class="cta"><h2>Sort your stars into Lists</h2><a class="button" href="/organize">Open the organizer demo</a><a class="button alt" href="https://github.com/armanckeser/stard">Stard on GitHub</a></aside>

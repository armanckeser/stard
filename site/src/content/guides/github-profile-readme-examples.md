---
title: "GitHub profile README examples and templates you can copy · Stard"
description: "Three GitHub profile README templates you can paste today: a short intro, a projects-first layout and a card layout, with notes on what each one says about you."
ogTitle: "GitHub profile README examples you can copy"
ogDescription: "Three GitHub profile README templates you can paste today: a short intro, a projects-first layout and a card layout, with notes on what each one says about you."
order: 9
card: "GitHub profile README examples"
blurb: "Three layouts to copy."
h1: "GitHub profile README examples you can copy"
answer: "Make a public repo named exactly like your username, add <code>README.md</code> at the root, and paste one of the templates below. The best profiles say who you are and what you build in the first two lines, then link the work."
lede: "Five layouts, from three lines of text to a page that rewrites itself every hour, plus fixes for a README that won't show up."
more:
  - ["/guides/github-profile-readme-cards/", "profile README cards"]
  - ["/guides/github-wrapped-stars/", "GitHub Wrapped 2026"]
jsonLd:
  - "{\"@context\":\"https://schema.org\",\"@type\":\"TechArticle\",\"headline\":\"GitHub profile README examples you can copy\",\"datePublished\":\"2026-12-02\",\"dateModified\":\"2026-12-02\",\"image\":\"https://stard.armanckeser.com/guides/img/profile-readme-simonw.webp\",\"author\":{\"@type\":\"Person\",\"name\":\"Armanc Keser\",\"url\":\"https://github.com/armanckeser\"},\"publisher\":{\"@type\":\"Organization\",\"name\":\"Stard\",\"url\":\"https://stard.armanckeser.com/\"}}"
  - "{\"@context\":\"https://schema.org\",\"@type\":\"FAQPage\",\"mainEntity\":[{\"@type\":\"Question\",\"name\":\"How do I make a GitHub profile README?\",\"acceptedAnswer\":{\"@type\":\"Answer\",\"text\":\"Create a public repository with exactly your username as the name, add a README.md file at the root, and write Markdown in the file. GitHub shows the file at the top of your profile.\"}},{\"@type\":\"Question\",\"name\":\"Why is my profile README not showing?\",\"acceptedAnswer\":{\"@type\":\"Answer\",\"text\":\"The repository must match your username exactly, be public, and hold a README.md with some content at the root. A private repository or a README inside a folder does not show on the profile.\"}},{\"@type\":\"Question\",\"name\":\"How do I keep a profile README up to date automatically?\",\"acceptedAnswer\":{\"@type\":\"Answer\",\"text\":\"Run a scheduled GitHub Actions workflow that rewrites README.md and commits the change. Simon Willison's profile does this every hour with a Python script.\"}},{\"@type\":\"Question\",\"name\":\"How do I show a different image in dark mode?\",\"acceptedAnswer\":{\"@type\":\"Answer\",\"text\":\"Wrap the image in a picture element with a source for prefers-color-scheme: dark, or add #gh-dark-mode-only and #gh-light-mode-only to the ends of two image URLs.\"}}]}"
---
## Set up the repo

1. Create a new repository with your username as the name, for example `octocat/octocat`. GitHub shows a note that the repo is special.
2. Make the repo <b>public</b> and tick <b>Add a README file</b>. GitHub skips an empty file.
3. Edit `README.md` and commit. The file now sits at the top of your profile page.

GitHub's own walkthrough: [managing your profile README](https://docs.github.com/en/account-and-profile/how-tos/profile-customization/managing-your-profile-readme).

## 1. The short intro

Three lines: who you are, what you work on, how to reach you. Plain Markdown loads fast and has no outside server to fail.

```
### Hi, I'm Octo
I build developer tools in Go and TypeScript. Right now: a CLI for release notes.
Find me at octo.dev or @octo on Bluesky.
```

## 2. Projects first

One line per project, each linked. A visitor sees the work before anything else.

```
## Things I made
- [releasebot](https://github.com/octo/releasebot) - writes release notes from merged PRs
- [tinylog](https://github.com/octo/tinylog) - a 200-line logger with zero dependencies
```

## 3. The README that updates itself

Simon Willison's profile lists his latest releases, blog posts and TILs in three columns. A [GitHub Actions workflow](https://github.com/simonw/simonw/blob/main/.github/workflows/build.yml) runs `build_readme.py` every hour and commits the new README.

<figure><img src="/guides/img/profile-readme-simonw.webp" width="1180" height="640" loading="lazy" alt="Simon Willison's GitHub profile: a one-line intro with links, then a table with Recent releases, On my blog and TIL columns, each entry dated"><figcaption>github.com/simonw on 2026-12-02. Every link in the table came from the hourly workflow.</figcaption></figure>

The pattern: a script fetches your feed, writes the Markdown between two HTML comments, and a scheduled workflow commits the result. Copy [simonw/simonw](https://github.com/simonw/simonw) as a starting point.

## 4. Stats and widgets

Image cards fill a profile fast. Pick one or two; each card is another server your profile depends on.

- <b>Stats card:</b> the public github-readme-stats host is paused. [Readme stats not working](/guides/github-readme-stats-not-working/) covers the working replacements.
- <b>Streak card:</b> [github-readme-streak-stats](https://github.com/DenverCoder1/github-readme-streak-stats), served at `streak-stats.demolab.com/?user=octocat`.
- <b>Contribution snake:</b> [Platane/snk](https://github.com/Platane/snk) turns your contribution graph into an animated SVG with a GitHub Action.

For dark and light themes, wrap the image in a `<picture>` element:

```
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="card-dark.svg">
  <img alt="My stats" src="card-light.svg">
</picture>
```

A shorter form: add `#gh-dark-mode-only` to the end of one image URL and `#gh-light-mode-only` to the other.

## 5. Cards from your stars

Cards built from your starred repos, as images that link to each repo. Stard's [profile composer](/compose) writes the Markdown for a top four card, your Lists, short reviews and a [Wrapped card](/guides/github-wrapped-stars/).

<figure><img src="/guides/img/top-four-card.jpg" width="1000" height="463" loading="lazy" alt="A top four card: build-your-own-x, awesome, public-apis and awesome-selfhosted"><figcaption>A top four card.</figcaption></figure>

```
[![My top four repos](https://stard.armanckeser.com/api/card/top4.svg?user=octocat&repos=astral-sh/uv,immich-app/immich,BurntSushi/ripgrep,sveltejs/svelte)](https://stard.armanckeser.com/?user=octocat)
```

## Profile README not showing?

- <b>The repo name differs from your username.</b> A renamed account needs the repo renamed too.
- <b>The repo is private.</b> Switch the repo to public in Settings.
- <b>The file sits in a folder or has another name.</b> GitHub reads `README.md` at the root.
- <b>An image shows as broken.</b> Open the image URL in a tab. A dead host shows an error page; a relative path like `./img/me.png` needs the file committed to the same repo.
- <b>Old images.</b> GitHub caches README images through a proxy. See [anonymized URLs](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/about-anonymized-urls) for how to refresh one.

## More examples

[awesome-github-profile-readme](https://github.com/abhisheknaiidu/awesome-github-profile-readme) collects hundreds of real profiles by style, from minimal to games. Browse a few for layout ideas.

<section class="stard"><h2>Build yours with Stard</h2><p>Type a username in the composer and you get a character card, your top four repos and your Lists as cards, with a live preview and a Copy button for the Markdown.</p><figure><img src="/guides/img/stard-profile-composer.webp" width="1200" height="760" loading="lazy" alt="Stard's Profile README composer: a username field, sections for Character, Top four and Lists on the left, and a live README preview on the right"><figcaption>Sections on the left, the README preview on the right.</figcaption></figure><a class="button" href="https://github.com/armanckeser/stard">★ Star stard on GitHub</a><a class="button alt" href="/compose">Open the profile composer</a></section>

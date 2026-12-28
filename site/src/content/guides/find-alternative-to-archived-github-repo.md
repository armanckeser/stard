---
title: "Archived GitHub repo? Find a maintained alternative"
description: "Your app's GitHub repo got archived or abandoned. Check for an active fork, then find a maintained alternative. Worked through with File Browser and MinIO."
ogTitle: "Your app's GitHub repo got archived. Now what?"
ogDescription: "Check for an active fork, find a maintained alternative, then vet the replacement. Worked through with File Browser and MinIO."
order: 7
card: "Replace an archived GitHub project"
blurb: "Find an active fork or a maintained alternative."
h1: "How to find a maintained alternative to an archived GitHub repo"
answer: "Check for an active fork first: open the repo's forks page sorted by stars, or run <a href=\"https://useful-forks.github.io/\">useful-forks</a>. If nobody picked the code up, search GitHub for repos that share the old repo's topics and had a push this year. Stard runs that search for any repo you've starred."
lede: "File Browser and MinIO were both archived in 2026, with about 97,000 stars between them. This guide uses the two as worked examples. All numbers were read on 2026-12-14."
more:
  - ["/guides/find-dead-repos-in-github-stars/", "find every dead repo in your stars"]
  - ["/alternatives/", "open source alternatives"]
  - ["/guides/organize-github-stars/", "organize your stars"]
jsonLd:
  - "{\"@context\":\"https://schema.org\",\"@type\":\"TechArticle\",\"headline\":\"How to find a maintained alternative to an archived GitHub repo\",\"datePublished\":\"2026-12-14\",\"dateModified\":\"2026-12-14\",\"image\":\"https://stard.armanckeser.com/guides/img/stars-sorted-by-health.webp\",\"author\":{\"@type\":\"Person\",\"name\":\"Armanc Keser\",\"url\":\"https://github.com/armanckeser\"},\"publisher\":{\"@type\":\"Organization\",\"name\":\"Stard\",\"url\":\"https://stard.armanckeser.com/\"}}"
---
**Quick check:** [type your GitHub username](/dead) to see every archived repo in your stars, with replacements for the best-known.

## Two projects archived in 2026

**File Browser** (35,806 stars) went into maintenance-only mode in March, as [the author's goodbye post](https://hacdias.com/2026/07/28/filebrowser/) explains. The [README](https://github.com/filebrowser/filebrowser) says the repo is archived on September 1, 2026, and GitHub's own timestamp is August 31, 08:25 UTC. The last release was v2.63.23 on July 27. Two known security problems stay unfixed, and the README tells people to keep File Browser off the open internet.

**MinIO** (61,206 stars) added a maintenance mode note to the [README](https://github.com/minio/minio) on December 3, 2025. The repo was archived on April 25, 2026. The README now says "no longer maintained" and points to AIStor, the company's own product.

Your installed copy keeps running after the repo is archived. Security fixes stop, so anything reachable from the internet should move first.

## Finished or abandoned?

If the repo is archived, the owner has stopped work on that copy. If not, read the open issues. A finished tool has old commits and few bug reports. An abandoned project has old commits and a pile of recent bug reports nobody answered.

[Find the dead repos in your stars](/guides/find-dead-repos-in-github-stars/) has commands that check every repo you've starred.

## 1. Look for an active fork

A good fork is the easiest move, since your data and config often carry over. Stard doesn't search forks. Use these instead:

- **GitHub's forks page.** Add `/forks?sort_by=stargazer_counts` to the repo's URL to see the most-starred forks first.
- **[useful-forks](https://useful-forks.github.io/)** lists the forks with commits the original lacks, and how far ahead each fork is. Big repos run into GitHub's rate limit, so paste in an access token for those.
- **[Active GitHub Forks](https://techgaun.github.io/active-forks/)** does a similar job in a sortable table.

Or ask the GitHub CLI:

```
gh api "repos/minio/minio/forks?sort=stargazers&per_page=5" \
  --jq '.[] | "\(.stargazers_count) \(.pushed_at[:10]) \(.full_name)"'
```

For MinIO, the most-starred fork is [pgsty/silo](https://github.com/pgsty/silo): 5,018 stars, 1,004 commits ahead, and a release on December 7, 2026. The project publishes a [migration guide](https://silo.pgsty.com/compatibility/migration/) from MinIO.

For File Browser, the fork lists miss the best-known candidate. [FileBrowser Quantum](https://github.com/gtsteffaniak/filebrowser) (9,626 stars) calls itself "a massive fork", but GitHub doesn't mark the repo as a fork. The top result you get is a project with 36 stars. When a fork list looks empty, search GitHub for the project's name too.

## 2. Find a different tool that does the same job

When no fork fits, look for another project. In Stard:

1. Run `npx github-stars-organizer`. Stard opens in your browser with your stars.
2. Click <b>Health</b> in the table header until the lowest scores are on top. Archived repos start out hidden, so remove the <b>archived hidden</b> filter above the table. Archived repos score 0.
3. Open a repo with a poor score and press <b>Find alternatives</b>.

<figure><img src="/guides/img/stars-sorted-by-health.webp" width="1810" height="730" loading="lazy" alt="Stard's stars table sorted by health: minio and filebrowser on top, both marked Archived with a 0.0 score, then AdGuardHome at 9.6 and others"><figcaption>A sample set of 12 starred self-hosted apps, lowest health first. The scores are live.</figcaption></figure>

Stard searches GitHub for repos with the same topics and description words, then drops the repos with no push in the last year. These are the full lists for both projects.

### File Browser alternatives

<figure><img src="/guides/img/filebrowser-alternatives.webp" width="728" height="1476" loading="lazy" style="max-width:364px" alt="Stard's active alternatives for File Browser: BoxBox, tinyfilemanager, KodExplorer, gtsteffaniak/filebrowser, rustyfiles, clifm and elio"><figcaption>All seven results for filebrowser/filebrowser.</figcaption></figure>

The first four run in a browser like File Browser does. The last three are desktop and terminal file managers, so skip them if you need a web page.

| Project | Stars | License | Last release |
|---|---|---|---|
| [FileBrowser Quantum](https://github.com/gtsteffaniak/filebrowser) | 9,626 | Apache-2.0 | 2026-11-24 |
| [KodExplorer](https://github.com/kalcaddle/KodExplorer) | 6,399 | GPLv3, per the README | 2026-09-28 |
| [Tiny File Manager](https://github.com/prasathmani/tinyfilemanager) | 6,037 | GPL-3.0 | 2024-11-05 |
| [BoxBox](https://github.com/jR4dh3y/BoxBox) | 377 | MIT | 2026-12-11 |

### MinIO alternatives

<figure><img src="/guides/img/minio-alternatives.webp" width="728" height="1172" loading="lazy" style="max-width:364px" alt="Stard's active alternatives for MinIO: rustfs, seaweedfs, juicefs, rclone and ceph"><figcaption>All five results for minio/minio.</figcaption></figure>

RustFS, SeaweedFS and Ceph store objects behind an S3 API, as MinIO does. JuiceFS is a file system that keeps data in an S3 store you already run, so skip JuiceFS here. rclone copies files between storage services, so use rclone to move your buckets to the new server.

We then ran five S3 servers on one machine and measured RAM, setup time, an S3 check and an rclone move of 3,000 files for each: [MinIO alternatives, tested](/alternatives/repo/minio/minio/).

| Project | Stars | License | Last release |
|---|---|---|---|
| [RustFS](https://github.com/rustfs/rustfs) | 37,240 | Apache-2.0 | 2026-11-26 |
| [SeaweedFS](https://github.com/seaweedfs/seaweedfs) | 36,575 | Apache-2.0 | 2026-12-07 |
| [Ceph](https://github.com/ceph/ceph) | 17,328 | mixed, mostly LGPL | no GitHub releases |

Stard keeps only the closest matches, so good projects can be missing. [Garage](https://github.com/deuxfleurs-org/garage), a small S3 server for home setups, didn't make Stard's list for MinIO and deserves a look.

## 3. Check four things before you switch

- **Your data.** Find out how to get everything out of the old app before you install the new app. File Browser serves normal files from a folder, so the files stay where they are, while users and share links live in a database. With MinIO, copy buckets over S3 with `rclone sync old:bucket new:bucket`, and keep the old server until the copy checks out.
- **The license.** A fork keeps the old license. A new project may use another. Read the README too: KodExplorer names GPLv3 there, but has no license file for GitHub to detect.
- **The last release.** Recent commits with no release for two years means you would be running untested code or an old version.
- **The people.** Open the contributors page. A project with one maintainer can end the same way as File Browser did.

<aside class="cta"><h2>Check the apps you've starred</h2><p>Stard is free and open source. Health scores need a GitHub login, so run Stard on your machine with the GitHub CLI signed in:</p><pre><code>npx github-stars-organizer</code></pre><p>The online demo loads anyone's public stars without a login and also has <b>Find alternatives</b>, but gives no health scores for the stars you load.</p><a class="button" href="https://github.com/armanckeser/stard">Stard on GitHub</a><a class="button alt" href="/organize">Try the demo</a></aside>

import { useMemo } from "react";
import { useLiveQuery } from "@tanstack/react-db";
import { repoTagCollection, tagCollection, type Repo, type Tag } from "./collections";

// Tags are the app's own, on top of GitHub's Lists: they are kept where notes and ratings are and never reach GitHub.

export type TagContext = {
  /** Every tag on at least one repo, the most used first. */
  tags: Tag[];
  /** repo id -> ids of its tags; a repo missing from the map has none */
  tagIdsByRepo: Map<string, string[]>;
};

export function useTags(): TagContext {
  const { data: tags } = useLiveQuery((q) => q.from({ tagCollection }).select(({ tagCollection }) => tagCollection));
  const { data: repoTags } = useLiveQuery((q) => q.from({ repoTagCollection }).select(({ repoTagCollection }) => repoTagCollection));

  return useMemo(() => {
    const tagIdsByRepo = new Map<string, string[]>();
    const uses = new Map<string, number>();
    for (const { repo_id, tag_id } of repoTags ?? []) {
      tagIdsByRepo.set(repo_id, [...(tagIdsByRepo.get(repo_id) ?? []), tag_id]);
      uses.set(tag_id, (uses.get(tag_id) ?? 0) + 1);
    }
    const used = (tags ?? []).filter((tag) => uses.has(tag.id));
    return { tags: used.sort((a, b) => uses.get(b.id)! - uses.get(a.id)! || a.name.localeCompare(b.name)), tagIdsByRepo };
  }, [tags, repoTags]);
}

const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** What someone typed as tag names: commas separate them, and a leading # is left out. */
export function tagNames(typed: string): string[] {
  return typed.split(",").map((name) => name.trim().replace(/^#+\s*/, "")).filter(Boolean);
}

/** The schema's own default; no screen shows a tag's color. */
const TAG_COLOR = "#00d47e";

// The self-hosted database refuses a repo's tag until the tag itself is stored.
const beingStored = new Map<string, Promise<unknown>>();

function tagNamed(name: string): Tag {
  const existing = tagCollection.toArray.find((tag) => sameName(tag.name, name));
  if (existing) return existing;
  const tag = { id: crypto.randomUUID(), name, color: TAG_COLOR };
  const stored = tagCollection.insert(tag).isPersisted.promise.finally(() => beingStored.delete(tag.id));
  stored.catch(() => {});
  beingStored.set(tag.id, stored);
  return tag;
}

/** Puts the typed tags on every repo that lacks them. A tag that already exists is reused, whatever its capitals. */
export async function addTags(typed: string, repos: Repo[]): Promise<void> {
  for (const tag of tagNames(typed).map(tagNamed)) {
    try {
      await beingStored.get(tag.id);
    } catch {
      // A toast has already said why the tag couldn't be stored.
      continue;
    }
    const tagged = new Set(repoTagCollection.toArray.filter((repoTag) => repoTag.tag_id === tag.id).map((repoTag) => repoTag.repo_id));
    for (const repo of repos) {
      if (!tagged.has(repo.id)) repoTagCollection.insert({ id: crypto.randomUUID(), repo_id: repo.id, tag_id: tag.id });
    }
  }
}

export function removeTag(repoId: string, tagId: string) {
  const ids = repoTagCollection.toArray.filter((repoTag) => repoTag.repo_id === repoId && repoTag.tag_id === tagId).map((repoTag) => repoTag.id);
  if (ids.length > 0) repoTagCollection.delete(ids);
}

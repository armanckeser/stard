import { expect, it } from "vitest";
import { starsSearch } from "./search";

it("keeps every filter a stars link can carry, old names included, and drops the rest", () => {
  const link = { sort: "health_score-low", language: "+Go", tags: "+t1", archived: "+true", starsMin: 100, usefulness_ratingMax: 4, freshness: "+dormant", user: "octocat" };
  expect(starsSearch({ ...link, ref: "somewhere", topics: { nested: true } })).toEqual(link);
});

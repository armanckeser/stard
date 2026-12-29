import { expect, it } from "vitest";
import type { TasteRepo } from "./taste";
import { yearTopics } from "./topics";

// Regression guarded: a year described by topics every year has ("ai", "python"), or by one topic
// spelled two ways.

let made = 0;
const starred = (year: number, count: number, topics: string, language: string | null = "Go"): TasteRepo[] =>
  Array.from({ length: count }, () => ({ id: `t${(made += 1)}`, full_name: `greendale/t${made}`, language, stars: 1, topics, starred_at: `${year}-05-01T00:00:00Z`, is_archived: false, pushed_at: null }));
const said = (repos: TasteRepo[]) => yearTopics(repos).map(({ year, topics }) => [year, topics.map((topic) => topic.name)]);

it("names what set each year apart, latest first, and leaves out what every year had", () => {
  const repos = [...starred(2025, 6, "terminal,flutter"), ...starred(2025, 6, "terminal"), ...starred(2026, 6, "terminal,mcp"), ...starred(2026, 8, "mcp")];
  expect(said(repos)).toEqual([[2026, ["mcp"]], [2025, ["terminal", "flutter"]]]);
});

it("drops languages and topics that say nothing about the year", () => {
  expect(said(starred(2026, 12, "ai,golang,python,open-source,awesome-list,cli,library,homelab"))).toEqual([[2026, ["homelab"]]]);
});

it("counts two spellings as one topic, under the common one, and keeps both to find the repos", () => {
  const [year] = yearTopics([...starred(2026, 7, "ai-agents"), ...starred(2026, 5, "ai-agent")]);
  expect(year.topics).toEqual([{ name: "ai-agents", spellings: ["ai-agents", "ai-agent"] }]);
});

it("does not repeat a topic inside a longer one", () => {
  expect(said([...starred(2026, 10, "claude-code,claude"), ...starred(2026, 2, "claude-code")])).toEqual([[2026, ["claude-code"]]]);
});

it("colors a year by the language it starred most", () => {
  expect(yearTopics([...starred(2026, 8, "homelab", "Rust"), ...starred(2026, 5, "homelab", "Go"), ...starred(2026, 9, "homelab", null)])[0]).toMatchObject({ stars: 22, language: "Rust" });
});

it("says nothing of a year with a handful of stars, or with no topics", () => {
  expect(said([...starred(2025, 4, "homelab"), ...starred(2026, 20, "")])).toEqual([]);
});

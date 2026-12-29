import { expect, it } from "vitest";
import { healthReport } from "./health-report";

// Regression guarded: the health picture showing on stars nobody scored, as zeros.

const area = (commit_recency: number, release_cadence: number) => ({ commit_recency, release_cadence, issue_resolution: 5, contributors: 5, star_velocity: 5 });

it("averages the scored repos and ranks the parts of the score, best first", () => {
  const report = healthReport([{ health_score: 9, health_data: area(10, 2) }, { health_score: 3, health_data: area(8, 0) }, { health_score: null, health_data: null }])!;
  expect(report).toMatchObject({ scored: 2, average: 6, bands: [{ id: "healthy", count: 1 }, { id: "okay", count: 0 }, { id: "poor", count: 1 }] });
  expect([report.areas[0], report.areas[4]]).toEqual([{ label: "Commits", value: 9 }, { label: "Releases", value: 1 }]);
});

it("is nothing while no repo has a score", () => {
  expect(healthReport([{ health_score: null, health_data: null }])).toBeNull();
});

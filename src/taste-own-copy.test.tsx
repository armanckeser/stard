// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Health } from "@/components/explore/health";
import type { Repo } from "@/lib/collections";

// Regression guarded: the health scores, which only your own copy has, and the button that refreshes
// them, lost when the old charts went.

vi.mock("@/lib/visitor", () => ({ useShownUser: () => null }));
vi.mock("@tanstack/react-router", () => ({ Link: ({ children }: { children: React.ReactNode }) => <a href="/organize">{children}</a> }));
vi.stubGlobal("fetch", async () => Response.json({ error: "No token" }, { status: 500 }));
afterEach(cleanup);

const scored = (health_score: number | null, commit_recency = 0, release_cadence = 0) =>
  ({ health_score, health_data: health_score === null ? null : { commit_recency, release_cadence, issue_resolution: 5, contributors: 5, star_velocity: 5 } }) as Repo;

it("says what the scores say and tells when a refresh fails", async () => {
  render(<Health repos={[scored(9, 10, 2), scored(3, 8, 0), scored(null)]} />);
  expect(screen.getByRole("heading").textContent).toBe("Your stars score 6.0 of 10 for health");
  expect(screen.getByText(/They do best on/).textContent).toBe("They do best on commits and worst on releases. Of the 2 with a score, 1 is healthy and 1 scores under 4.");
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Refresh Health" })); });
  expect((await screen.findByText(/^Error:/)).getAttribute("role")).toBe("status");
});

it("shows nothing without scores", () => {
  const { container } = render(<Health repos={[scored(null)]} />);
  expect(container.innerHTML).toBe("");
});

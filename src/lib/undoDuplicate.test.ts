import { describe, expect, it } from "vitest";
import {
  removeDuplicatedCue,
  removeDuplicatedDancers,
} from "./undoDuplicate";
import type { ChoreographyProjectJson } from "../types/choreography";

function projectFixture(): ChoreographyProjectJson {
  return {
    formations: [
      {
        id: "f1",
        dancers: [
          { id: "d1", label: "A", xPct: 40, yPct: 50 },
          { id: "d2", label: "B", xPct: 60, yPct: 50 },
          { id: "clone1", label: "A′", xPct: 42.5, yPct: 52.5 },
        ],
        confirmedDancerCount: 3,
      },
      {
        id: "f2",
        dancers: [{ id: "d1", label: "A", xPct: 30, yPct: 50 }],
        confirmedDancerCount: 1,
      },
    ],
    cues: [
      { id: "cue1", tStartSec: 0, tEndSec: 4, formationId: "f1" },
      { id: "cue2", tStartSec: 4, tEndSec: 8, formationId: "f2" },
    ],
    activeFormationId: "f2",
  } as unknown as ChoreographyProjectJson;
}

describe("removeDuplicatedDancers", () => {
  it("removes only the clones and updates the dancer count", () => {
    const next = removeDuplicatedDancers(projectFixture(), "f1", ["clone1"]);
    expect(next.formations[0]!.dancers.map((d) => d.id)).toEqual(["d1", "d2"]);
    expect(next.formations[0]!.confirmedDancerCount).toBe(2);
    expect(next.formations[1]!.dancers).toHaveLength(1);
  });

  it("returns the same project when clones are already gone", () => {
    const project = projectFixture();
    expect(removeDuplicatedDancers(project, "f1", ["missing"])).toBe(project);
    expect(removeDuplicatedDancers(project, "nope", ["clone1"])).toBe(project);
    expect(removeDuplicatedDancers(project, "f1", [])).toBe(project);
  });
});

describe("removeDuplicatedCue", () => {
  it("removes the duplicated cue and its formation, restoring active", () => {
    const next = removeDuplicatedCue(projectFixture(), "cue2", "cue1");
    expect(next.cues.map((c) => c.id)).toEqual(["cue1"]);
    expect(next.formations.map((f) => f.id)).toEqual(["f1"]);
    expect(next.activeFormationId).toBe("f1");
  });

  it("keeps a formation still referenced by another cue", () => {
    const project = projectFixture();
    project.cues[1] = { ...project.cues[1]!, formationId: "f1" };
    project.activeFormationId = "f1";
    const next = removeDuplicatedCue(project, "cue2", "cue1");
    expect(next.cues.map((c) => c.id)).toEqual(["cue1"]);
    expect(next.formations.map((f) => f.id)).toEqual(["f1", "f2"]);
    expect(next.activeFormationId).toBe("f1");
  });

  it("returns the same project when the cue is already gone", () => {
    const project = projectFixture();
    expect(removeDuplicatedCue(project, "missing", "cue1")).toBe(project);
  });
});

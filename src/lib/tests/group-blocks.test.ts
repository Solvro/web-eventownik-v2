import { describe, expect, it } from "vitest";

import { findOverfilledBlocks } from "@/lib/group-blocks";

type Occupancy = Record<string, { capacity: number | null; count: number }>;

/** Each person is written as [stored block, chosen block], null for no block */
function check(people: [string | null, string | null][], occupancy: Occupancy) {
  return findOverfilledBlocks(
    people.map(([stored, chosen], index) => ({
      fieldName: `person-${String(index)}`,
      stored: stored === null ? [] : [stored],
      chosen: chosen === null ? [] : [chosen],
    })),
    (blockUuid) => occupancy[blockUuid],
  );
}

describe("findOverfilledBlocks", () => {
  it("counts the place left by the participant when both companions join", () => {
    expect(
      check(
        [
          ["A", "B"],
          [null, "A"],
          [null, "A"],
        ],
        { A: { capacity: 2, count: 1 }, B: { capacity: 2, count: 0 } },
      ),
    ).toEqual([]);
  });

  it("lets the participant take the place a companion leaves in a full block", () => {
    expect(
      check(
        [
          [null, "A"],
          ["A", "B"],
        ],
        { A: { capacity: 1, count: 1 }, B: { capacity: 1, count: 0 } },
      ),
    ).toEqual([]);
  });

  it("lets two people swap places in full blocks", () => {
    expect(
      check(
        [
          ["A", "B"],
          ["B", "A"],
        ],
        { A: { capacity: 1, count: 1 }, B: { capacity: 1, count: 1 } },
      ),
    ).toEqual([]);
  });

  it("rejects joining a full block that nobody in the group leaves", () => {
    expect(
      check(
        [
          ["A", "B"],
          ["A", "A"],
        ],
        { A: { capacity: 2, count: 2 }, B: { capacity: 1, count: 1 } },
      ),
    ).toEqual([{ blockUuid: "B", free: 0, fieldNames: ["person-0"] }]);
  });

  it("rejects replacing a person in an over-capacity block", () => {
    expect(
      check(
        [
          ["A", null],
          [null, "A"],
        ],
        { A: { capacity: 1, count: 3 } },
      ),
    ).toEqual([{ blockUuid: "A", free: 0, fieldNames: ["person-1"] }]);
  });

  it("lets a person already in an over-capacity block stay there", () => {
    expect(check([["A", "A"]], { A: { capacity: 1, count: 3 } })).toEqual([]);
  });

  it("doesn't limit blocks without a capacity", () => {
    expect(check([[null, "A"]], { A: { capacity: null, count: 100 } })).toEqual(
      [],
    );
  });
});

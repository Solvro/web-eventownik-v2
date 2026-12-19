import { describe, expect, it } from "vitest";

import { EventFormGeneralInfoSchema } from "../general-info-form";

const FORM = {
  name: "Form",
  description: "<p>Description</p>",
  openTime: "12:00",
  closeTime: "12:00",
  openDate: new Date("2027-01-01"),
  closeDate: new Date("2027-01-02"),
  openCondition: "MANUAL",
  isFirstForm: true,
  isOpen: true,
  allowCompanions: true,
};

function getErrors(values: Record<string, unknown>) {
  const result = EventFormGeneralInfoSchema.safeParse({ ...FORM, ...values });
  return result.success
    ? []
    : result.error.issues.map((issue) => [issue.path[0], issue.message]);
}

describe("companions limit of the registration form", () => {
  it.each([1, "2", 20])("accepts %s", (maxCompanions) => {
    expect(getErrors({ maxCompanions })).toEqual([]);
  });

  it.each(["", 0, 21, 1.5])("rejects '%s'", (maxCompanions) => {
    expect(getErrors({ maxCompanions })).toEqual([
      ["maxCompanions", "maxCompanionsInvalid"],
    ]);
  });

  it("ignores the limit when its field is hidden", () => {
    expect(getErrors({ maxCompanions: "", allowCompanions: false })).toEqual(
      [],
    );
    expect(getErrors({ maxCompanions: "", isFirstForm: false })).toEqual([]);
  });
});

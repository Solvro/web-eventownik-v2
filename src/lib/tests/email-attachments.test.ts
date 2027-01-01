import { describe, expect, it } from "vitest";

import { validateEmailAttachments } from "@/lib/email-attachments";

const MB = 1024 * 1024;

function createFile(name: string, size = 10, type = "application/pdf") {
  return new File([new Uint8Array(size)], name, { type });
}

describe("validateEmailAttachments", () => {
  it("accepts valid files and reports a reason for each of the others", () => {
    const { accepted, errors } = validateEmailAttachments(
      [
        createFile("rules.pdf"),
        createFile("huge.pdf", 5 * MB + 1),
        createFile("notes.txt", 10, "text/plain"),
        createFile("exactly-5-mb.pdf", 5 * MB),
      ],
      [],
    );

    expect(accepted.map(({ name }) => name)).toEqual([
      "rules.pdf",
      "exactly-5-mb.pdf",
    ]);
    expect(errors).toEqual([
      { fileName: "huge.pdf", reason: "fileTooLarge" },
      { fileName: "notes.txt", reason: "invalidType" },
    ]);
  });

  it("counts files that are already on the list", () => {
    const current = Array.from({ length: 4 }, () => ({ size: 1 }));

    const { accepted, errors } = validateEmailAttachments(
      [createFile("fifth.pdf"), createFile("sixth.pdf")],
      current,
    );

    expect(accepted.map(({ name }) => name)).toEqual(["fifth.pdf"]);
    expect(errors).toEqual([{ fileName: "sixth.pdf", reason: "tooManyFiles" }]);
  });

  it("still accepts a smaller file after one that exceeds the total size", () => {
    const { accepted, errors } = validateEmailAttachments(
      [createFile("big.pdf", 5 * MB), createFile("small.pdf", 4 * MB)],
      [{ size: 5 * MB }, { size: 5 * MB }],
    );

    expect(accepted.map(({ name }) => name)).toEqual(["small.pdf"]);
    expect(errors).toEqual([{ fileName: "big.pdf", reason: "totalTooLarge" }]);
  });

  it("recognizes the type by the extension when the browser doesn't know it", () => {
    const { accepted, errors } = validateEmailAttachments(
      [createFile("Old Rules.DOC", 10, ""), createFile("unknown", 10, "")],
      [],
    );

    expect(accepted.map(({ name, type }) => ({ name, type }))).toEqual([
      { name: "Old Rules.DOC", type: "application/msword" },
    ]);
    expect(errors).toEqual([{ fileName: "unknown", reason: "invalidType" }]);
  });
});

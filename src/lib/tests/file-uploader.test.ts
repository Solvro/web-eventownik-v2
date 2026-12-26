import { describe, expect, it, vi } from "vitest";

import { FileUploadError, createFileUploader } from "@/lib/file-uploader";
import type { FileUploadResult } from "@/lib/file-uploader";

const HOUR = 60 * 60 * 1000;

function uploaded(fileToken: string, expiresIn = HOUR): FileUploadResult {
  return { success: true, fileToken, expiresAt: Date.now() + expiresIn };
}

describe("createFileUploader", () => {
  it("uploads each file only once", async () => {
    const upload = vi
      .fn<(file: File) => Promise<FileUploadResult>>()
      .mockResolvedValueOnce(uploaded("a"))
      .mockResolvedValueOnce(uploaded("b"));
    const uploader = createFileUploader(upload);
    const first = new File(["1"], "same-name");
    const second = new File(["2"], "same-name");

    expect(await uploader.getToken(first)).toBe("a");
    expect(await uploader.getToken(second)).toBe("b");
    expect(await uploader.getToken(first)).toBe("a");
    expect(upload).toHaveBeenCalledTimes(2);
  });

  it("keeps the uploaded files when a later one fails", async () => {
    const upload = vi
      .fn<(file: File) => Promise<FileUploadResult>>()
      .mockResolvedValueOnce(uploaded("a"))
      .mockResolvedValueOnce({ success: false, status: 429 })
      .mockResolvedValueOnce(uploaded("b"));
    const uploader = createFileUploader(upload);
    const first = new File(["1"], "first");
    const second = new File(["2"], "second");

    await uploader.getToken(first);
    await expect(uploader.getToken(second)).rejects.toEqual(
      new FileUploadError(429),
    );

    expect(await uploader.getToken(first)).toBe("a");
    expect(await uploader.getToken(second)).toBe("b");
    expect(upload).toHaveBeenCalledTimes(3);
  });

  it("uploads again when the token expired or was reset", async () => {
    const upload = vi
      .fn<(file: File) => Promise<FileUploadResult>>()
      .mockResolvedValueOnce(uploaded("expired", -1))
      .mockResolvedValueOnce(uploaded("a"))
      .mockResolvedValueOnce(uploaded("b"));
    const uploader = createFileUploader(upload);
    const file = new File(["1"], "file");

    await uploader.getToken(file);
    expect(await uploader.getToken(file)).toBe("a");
    uploader.reset();
    expect(await uploader.getToken(file)).toBe("b");
  });
});

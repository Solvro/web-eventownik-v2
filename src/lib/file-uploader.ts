export type FileUploadResult =
  | {
      success: true;
      fileToken: string;
      /** When the backend deletes the file if no submission used it */
      expiresAt: string | number;
    }
  | { success: false; status?: number };

export class FileUploadError extends Error {
  constructor(public readonly status?: number) {
    super(`File upload failed with status ${String(status)}`);
    this.name = "FileUploadError";
  }
}

/**
 * Uploads files one by one and remembers their tokens, so submitting the same files again
 * (e.g. after a taken email) doesn't upload them again.
 */
export function createFileUploader(
  upload: (file: File) => Promise<FileUploadResult>,
) {
  let uploaded = new WeakMap<File, { fileToken: string; expiresAt: number }>();

  return {
    /** Returns the token of the uploaded file. Throws `FileUploadError` when the upload fails */
    async getToken(file: File) {
      const known = uploaded.get(file);
      if (known !== undefined && known.expiresAt > Date.now()) {
        return known.fileToken;
      }
      const result = await upload(file);
      if (!result.success) {
        throw new FileUploadError(result.status);
      }
      uploaded.set(file, {
        fileToken: result.fileToken,
        expiresAt: new Date(result.expiresAt).getTime(),
      });
      return result.fileToken;
    },
    /** Forgets the tokens, e.g. when it's unknown whether a submission already used them */
    reset() {
      uploaded = new WeakMap();
    },
  };
}

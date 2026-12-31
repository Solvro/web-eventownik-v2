import type { EmailAttachment, EmailAttachmentItem } from "@/types/emails";

/** Default limits of the backend. They are set in its environment and the API doesn't expose them */
export const EMAIL_ATTACHMENT_MAX_FILE_SIZE_MB = 5;
export const EMAIL_ATTACHMENT_MAX_TOTAL_SIZE_MB = 14;
export const EMAIL_ATTACHMENT_MAX_COUNT = 5;

const BYTES_PER_MB = 1024 * 1024;

const EXTENSION_TO_MIME_TYPE = new Map([
  ["pdf", "application/pdf"],
  ["jpg", "image/jpeg"],
  ["jpeg", "image/jpeg"],
  ["png", "image/png"],
  ["webp", "image/webp"],
  ["doc", "application/msword"],
  [
    "docx",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ],
]);

const ALLOWED_MIME_TYPES = new Set(EXTENSION_TO_MIME_TYPE.values());

/** Value of the `accept` attribute of the file input */
export const EMAIL_ATTACHMENT_ACCEPT = [...EXTENSION_TO_MIME_TYPE.keys()]
  .map((extension) => `.${extension}`)
  .join(",");

export type EmailAttachmentErrorReason =
  | "invalidType"
  | "fileTooLarge"
  | "tooManyFiles"
  | "totalTooLarge"
  | "uploadFailed";

export interface EmailAttachmentError {
  fileName: string;
  reason: EmailAttachmentErrorReason;
}

/**
 * Copies the file with its MIME type filled in. Browsers leave the type empty when the system
 * doesn't know the extension (e.g. `.doc` without Word installed), and the backend rejects such files.
 */
function withMimeType(file: File) {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  return new File([file], file.name, {
    type:
      file.type === ""
        ? (EXTENSION_TO_MIME_TYPE.get(extension) ?? "")
        : file.type,
  });
}

/** Splits the picked files into the ones that can be uploaded and the ones that break a limit */
export function validateEmailAttachments(
  files: File[],
  current: Pick<EmailAttachment, "size">[],
) {
  const accepted: File[] = [];
  const errors: EmailAttachmentError[] = [];
  let count = current.length;
  let totalSize = current.reduce((sum, { size }) => sum + size, 0);

  function getErrorReason(file: File): EmailAttachmentErrorReason | null {
    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      return "invalidType";
    }
    if (file.size > EMAIL_ATTACHMENT_MAX_FILE_SIZE_MB * BYTES_PER_MB) {
      return "fileTooLarge";
    }
    if (count >= EMAIL_ATTACHMENT_MAX_COUNT) {
      return "tooManyFiles";
    }
    if (
      totalSize + file.size >
      EMAIL_ATTACHMENT_MAX_TOTAL_SIZE_MB * BYTES_PER_MB
    ) {
      return "totalTooLarge";
    }
    return null;
  }

  for (const file of files.map((picked) => withMimeType(picked))) {
    const reason = getErrorReason(file);
    if (reason === null) {
      accepted.push(file);
      count += 1;
      totalSize += file.size;
    } else {
      errors.push({ fileName: file.name, reason });
    }
  }

  return { accepted, errors };
}

/** Converts attachments saved in a template to the items of the attachments section */
export function toEmailAttachmentItems(
  attachments: EmailAttachment[],
): EmailAttachmentItem[] {
  return attachments.map(({ id, name, size }) => ({ key: id, id, name, size }));
}

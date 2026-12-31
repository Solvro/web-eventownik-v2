import { useMemo, useRef, useState } from "react";
import type { Dispatch, SetStateAction } from "react";

import {
  deleteEmailAttachment,
  uploadEmailAttachment,
} from "@/app/dashboard/events/[uuid]/emails/attachment-actions";
import { validateEmailAttachments } from "@/lib/email-attachments";
import type {
  EmailAttachmentError,
  EmailAttachmentErrorReason,
} from "@/lib/email-attachments";
import { FileUploadError, createFileUploader } from "@/lib/file-uploader";
import type { EmailAttachment, EmailAttachmentItem } from "@/types/emails";

type AttachmentIdsResult =
  | {
      success: true;
      /** The complete list of attachments, `undefined` when it didn't change */
      attachmentIds: string[] | undefined;
    }
  | { success: false };

const NO_ATTACHMENTS: EmailAttachment[] = [];

function getUploadErrorReason(error: unknown): EmailAttachmentErrorReason {
  const status = error instanceof FileUploadError ? error.status : undefined;
  if (status === 400) {
    return "invalidType";
  }
  return status === 413 ? "fileTooLarge" : "uploadFailed";
}

/**
 * Manages attachments of an email template. The list itself is kept by the caller,
 * so it can live in an atom as well as in a component state.
 */
export function useEmailAttachments({
  eventUuid,
  items,
  setItems,
  savedAttachments = NO_ATTACHMENTS,
}: {
  eventUuid: string;
  items: EmailAttachmentItem[];
  setItems: Dispatch<SetStateAction<EmailAttachmentItem[]>>;
  /** Attachments the template had when the form was opened */
  savedAttachments?: EmailAttachment[];
}) {
  const [savedIds, setSavedIds] = useState(() =>
    savedAttachments.map(({ id }) => id),
  );
  const [errors, setErrors] = useState<EmailAttachmentError[]>([]);
  // Changes when the form is discarded, so uploads started before that don't report to the next one
  const formVersion = useRef(0);
  const uploader = useMemo(
    () =>
      createFileUploader(async (file) =>
        uploadEmailAttachment(eventUuid, file),
      ),
    [eventUuid],
  );

  const isUploading = items.some(({ id }) => id === null);
  const isDirty =
    items.length !== savedIds.length ||
    items.some(({ id }, index) => id !== savedIds[index]);

  /** Uploads the file unless it has a valid token already. Drops it from the list when that fails */
  async function uploadItem(key: string, file: File) {
    const version = formVersion.current;
    try {
      const id = await uploader.getToken(file);
      setItems((previous) =>
        previous.map((item) => (item.key === key ? { ...item, id } : item)),
      );
      return id;
    } catch (error) {
      // The action already logs uploads refused by the backend
      if (!(error instanceof FileUploadError)) {
        console.error("[useEmailAttachments] Failed to upload a file:", error);
      }
      setItems((previous) => previous.filter((item) => item.key !== key));
      if (version === formVersion.current) {
        setErrors((previous) => [
          ...previous,
          { fileName: file.name, reason: getUploadErrorReason(error) },
        ]);
      }
      return null;
    }
  }

  async function addFiles(files: File[]) {
    const version = formVersion.current;
    const { accepted, errors: validationErrors } = validateEmailAttachments(
      files,
      items,
    );
    const newItems = accepted.map((file) => ({
      key: crypto.randomUUID(),
      id: null,
      name: file.name,
      size: file.size,
      file,
    }));

    setErrors(validationErrors);
    setItems((previous) => [...previous, ...newItems]);

    for (const { key, file } of newItems) {
      if (version !== formVersion.current) {
        return;
      }
      await uploadItem(key, file);
    }
  }

  async function removeItem({ key, id }: EmailAttachmentItem) {
    setErrors([]);
    setItems((previous) => previous.filter((item) => item.key !== key));

    // The backend deletes attachments of a saved template once it's saved without them
    if (id === null || savedIds.includes(id)) {
      return;
    }
    try {
      await deleteEmailAttachment(eventUuid, id);
    } catch (error) {
      // Not worth bothering the user, the backend deletes unused files after they expire
      console.error("[useEmailAttachments] Failed to delete a file:", error);
    }
  }

  /** Returns `attachmentIds` to save. Files whose tokens expired in the meantime are uploaded again */
  async function getIdsForSave(): Promise<AttachmentIdsResult> {
    if (!isDirty) {
      return { success: true, attachmentIds: undefined };
    }

    setErrors([]);
    const attachmentIds: (string | null)[] = [];
    for (const { key, id, file } of items) {
      const isSaved = id !== null && savedIds.includes(id);
      attachmentIds.push(
        isSaved || file === undefined ? id : await uploadItem(key, file),
      );
    }

    const uploadedIds = attachmentIds.filter((id) => id !== null);
    return uploadedIds.length === attachmentIds.length
      ? { success: true, attachmentIds: uploadedIds }
      : { success: false };
  }

  /** Call after the template was saved with the ids returned by `getIdsForSave` */
  function markSaved(attachmentIds: string[] | undefined) {
    if (attachmentIds !== undefined) {
      setSavedIds(attachmentIds);
    }
  }

  /** Call when the form is discarded or cleared, together with emptying the list */
  function reset() {
    formVersion.current += 1;
    setErrors([]);
  }

  return {
    items,
    errors,
    isUploading,
    isDirty,
    addFiles,
    removeItem,
    getIdsForSave,
    markSaved,
    reset,
  };
}

export type EmailAttachments = ReturnType<typeof useEmailAttachments>;

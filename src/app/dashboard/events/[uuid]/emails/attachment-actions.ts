"use server";

import { API_URL } from "@/lib/api";
import type { FileUploadResult } from "@/lib/file-uploader";
import { verifySession } from "@/lib/session";

/**
 * Uploads one attachment and returns its token, which is then sent in `attachmentIds` of a template.
 * The backend deletes the file if no template uses it before `expiresAt`.
 */
export async function uploadEmailAttachment(
  eventUuid: string,
  file: File,
): Promise<FileUploadResult> {
  const session = await verifySession();
  if (session == null) {
    return { success: false, status: 401 };
  }

  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(
    `${API_URL}/events/${encodeURIComponent(eventUuid)}/emails/attachments`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${session.bearerToken}` },
      body: formData,
    },
  );

  if (!response.ok) {
    console.error(
      "[uploadEmailAttachment action] Failed to upload an attachment:",
      { eventUuid, status: response.status, body: await response.text() },
    );
    return { success: false, status: response.status };
  }

  const { attachmentToken, expiresAt } = (await response.json()) as {
    attachmentToken: string;
    expiresAt: number;
  };
  return { success: true, fileToken: attachmentToken, expiresAt };
}

/** Deletes an uploaded attachment that no template uses yet */
export async function deleteEmailAttachment(
  eventUuid: string,
  attachmentId: string,
) {
  const session = await verifySession();
  if (session == null) {
    return { success: false };
  }

  const response = await fetch(
    `${API_URL}/events/${encodeURIComponent(eventUuid)}/emails/attachments/${encodeURIComponent(attachmentId)}`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${session.bearerToken}` },
    },
  );

  if (!response.ok) {
    console.error(
      "[deleteEmailAttachment action] Failed to delete an attachment:",
      {
        eventUuid,
        attachmentId,
        status: response.status,
        body: await response.text(),
      },
    );
  }

  return { success: response.ok };
}

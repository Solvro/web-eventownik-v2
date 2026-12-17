"use server";

import { headers } from "next/headers";

import type { EventDetailsKey } from "@/i18n/utils";
import { API_URL } from "@/lib/api";
import type { FileUploadResult } from "@/lib/file-uploader";
import { isValidUuid } from "@/lib/is-valid-uuid";

interface ErrorResponse {
  message?: string | string[];
  /** Sent with 409 Conflict: the emails that are already registered for the event */
  takenEmails?: string[];
}

export interface CompanionSubmission {
  /** A new companion, registered with this email (registration form) */
  email?: string;
  /** An existing companion of the participant (later forms) */
  participantId?: string;
  /** Attribute values keyed by attribute UUID */
  values: Record<string, unknown>;
  /** Tokens of the uploaded files keyed by attribute UUID */
  fileTokens: Record<string, string>;
}

interface SubmitFormOptions {
  values: Record<string, unknown>;
  /**
   * Legacy events have IDs, new events have slugs - this handles both
   */
  eventUuid: string;
  formUuid: string;
  /** Tokens of the uploaded files keyed by attribute UUID */
  fileTokens: Record<string, string>;
  participantSlug?: string;
  /** Registration form only */
  gdprConsent?: boolean;
  /** Registration form only, when the event has terms */
  termsAccepted?: boolean;
  /** New companions on the registration form, existing companions on later forms */
  companions?: CompanionSubmission[];
}

export interface SubmitFormError {
  message?: string;
  key?: EventDetailsKey;
  values?: Record<string, string | number | Date>;
}

interface SubmitFormResult {
  success: boolean;
  isEmailTaken?: boolean;
  takenEmails?: string[];
  error?: SubmitFormError;
}

/**
 * Uploads one file of the form and returns its token, which is then sent as the attribute value.
 * Each file is a separate action, so a group's files don't add up to the action body size limit.
 */
export async function uploadFormFile(
  eventUuid: string,
  formUuid: string,
  file: File,
): Promise<FileUploadResult> {
  if (!isValidUuid(formUuid)) {
    return { success: false };
  }

  const formData = new FormData();
  formData.append("file", file);

  // The backend throttles uploads per client IP, so pass the participant's IP instead of the server's
  const requestHeaders = await headers();
  const forwardedFor = requestHeaders.get("x-forwarded-for");

  try {
    const response = await fetch(
      `${API_URL}/public/events/${encodeURIComponent(eventUuid)}/forms/${encodeURIComponent(formUuid)}/files`,
      {
        method: "POST",
        body: formData,
        ...(forwardedFor != null && {
          headers: { "X-Forwarded-For": forwardedFor },
        }),
      },
    );

    if (!response.ok) {
      console.error(
        "[uploadFormFile] Failed to upload file: %s",
        file.name,
        response.status,
      );
      return { success: false, status: response.status };
    }

    const { fileToken, expiresAt } = (await response.json()) as {
      fileToken: string;
      expiresAt: string | number;
    };
    return { success: true, fileToken, expiresAt };
  } catch (error) {
    console.error(
      "[uploadFormFile] Failed to upload file: %s",
      file.name,
      error,
    );
    return { success: false };
  }
}

/** Returns the attribute values of one person in the submission format */
function toAttributes(
  values: Record<string, unknown>,
  fileTokens: Record<string, string>,
) {
  const {
    email: _email,
    "cf-turnstile-response": _turnstileToken,
    ...attributeValues
  } = values;
  const regularAttributes = Object.entries(attributeValues)
    .filter(([attributeUuid]) => !Object.hasOwn(fileTokens, attributeUuid))
    .map(([attributeUuid, value]) => ({
      attributeUuid,
      value: value === "null" ? null : (value ?? null),
    }));
  const fileAttributes = Object.entries(fileTokens).map(
    ([attributeUuid, value]) => ({ attributeUuid, value }),
  );

  return [...regularAttributes, ...fileAttributes];
}

/**
 * Server action for both register and 2nd stage participant form submissions.
 */
export async function submitParticipantForm({
  values,
  eventUuid,
  formUuid,
  fileTokens,
  participantSlug,
  gdprConsent,
  termsAccepted,
  companions = [],
}: SubmitFormOptions): Promise<SubmitFormResult> {
  if (!isValidUuid(formUuid)) {
    return { success: false, error: { message: "Invalid form identifier" } };
  }

  try {
    const payload = {
      email: values.email,
      "cf-turnstile-response": values["cf-turnstile-response"],
      ...(participantSlug != null && { participantId: participantSlug }),
      ...(gdprConsent !== undefined && { gdprConsent }),
      ...(termsAccepted !== undefined && { termsAccepted }),
      ...(companions.length > 0 && {
        companions: companions.map((companion) => ({
          ...(companion.email !== undefined && { email: companion.email }),
          ...(companion.participantId !== undefined && {
            participantId: companion.participantId,
          }),
          attributes: toAttributes(companion.values, companion.fileTokens),
        })),
      }),
      attributes: toAttributes(values, fileTokens),
    };

    const response = await fetch(
      `${API_URL}/public/events/${encodeURIComponent(eventUuid)}/forms/${encodeURIComponent(formUuid)}/submit`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      },
    );

    if (!response.ok) {
      const errorData = (await response.json()) as ErrorResponse;

      console.error(
        "[submitParticipantForm] Error when submitting form",
        response,
        errorData,
      );

      const errorMessages = [errorData.message ?? []]
        .flat()
        .filter(Boolean)
        .join("\n");

      return {
        success: false,
        // The backend responds with 409 only when the email is already registered for the event
        isEmailTaken: response.status === 409,
        takenEmails: errorData.takenEmails,
        error: errorMessages
          ? { message: errorMessages }
          : {
              key: "httpError" as EventDetailsKey,
              values: {
                status: response.status,
                statusText: response.statusText,
              },
            },
      };
    }
  } catch (error) {
    console.error("[submitParticipantForm] Error when submitting form", error);
    return { success: false };
  }

  return { success: true };
}

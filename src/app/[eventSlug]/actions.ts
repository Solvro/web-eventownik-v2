"use server";

import { headers } from "next/headers";

import type { EventDetailsKey } from "@/i18n/utils";
import { API_URL } from "@/lib/api";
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
  /** Files named by their attribute UUID */
  files: File[];
}

interface SubmitFormOptions {
  values: Record<string, unknown>;
  /**
   * Legacy events have IDs, new events have slugs - this handles both
   */
  eventUuid: string;
  formUuid: string;
  files: File[];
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

interface UploadFileResponse {
  fileToken: string;
  expiresAt: string;
}

async function uploadFormFile(
  eventUuid: string,
  formUuid: string,
  file: File,
): Promise<UploadFileResponse> {
  const formData = new FormData();
  formData.append("file", file);

  // The backend throttles uploads per client IP, so pass the participant's IP instead of the server's
  const requestHeaders = await headers();
  const forwardedFor = requestHeaders.get("x-forwarded-for");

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
    throw new Error(`Failed to upload file: ${file.name}`);
  }

  return (await response.json()) as UploadFileResponse;
}

/**
 * Uploads the files of one person and returns their attribute values in the submission format.
 * Files are named by their attribute UUID.
 */
async function toAttributes(
  eventUuid: string,
  formUuid: string,
  values: Record<string, unknown>,
  files: File[],
) {
  const fileAttributes = await Promise.all(
    files.map(async (file) => {
      const result = await uploadFormFile(eventUuid, formUuid, file);
      return {
        attributeUuid: file.name,
        value: result.fileToken,
      };
    }),
  );

  const {
    email: _email,
    "cf-turnstile-response": _turnstileToken,
    ...attributeValues
  } = values;
  const uploadedAttributeUuids = new Set(
    fileAttributes.map((attribute) => attribute.attributeUuid),
  );
  const regularAttributes = Object.entries(attributeValues)
    .filter(([attributeUuid]) => !uploadedAttributeUuids.has(attributeUuid))
    .map(([attributeUuid, value]) => ({
      attributeUuid,
      value: value === "null" ? null : (value ?? null),
    }));

  return [...regularAttributes, ...fileAttributes];
}

/**
 * Server action for both register and 2nd stage participant form submissions.
 */
export async function submitParticipantForm({
  values,
  eventUuid,
  formUuid,
  files,
  participantSlug,
  gdprConsent,
  termsAccepted,
  companions = [],
}: SubmitFormOptions): Promise<SubmitFormResult> {
  if (!isValidUuid(formUuid)) {
    return { success: false, error: { message: "Invalid form identifier" } };
  }

  try {
    const [ownAttributes, ...companionAttributes] = await Promise.all([
      toAttributes(eventUuid, formUuid, values, files),
      ...companions.map(async (companion) =>
        toAttributes(eventUuid, formUuid, companion.values, companion.files),
      ),
    ]);

    const payload = {
      email: values.email,
      "cf-turnstile-response": values["cf-turnstile-response"],
      ...(participantSlug != null && { participantId: participantSlug }),
      ...(gdprConsent !== undefined && { gdprConsent }),
      ...(termsAccepted !== undefined && { termsAccepted }),
      ...(companions.length > 0 && {
        companions: companions.map((companion, index) => ({
          ...(companion.email !== undefined && { email: companion.email }),
          ...(companion.participantId !== undefined && {
            participantId: companion.participantId,
          }),
          attributes: companionAttributes[index],
        })),
      }),
      attributes: ownAttributes,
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

"use server";

import { getLocale } from "next-intl/server";

import type { EventDetailsKey } from "@/i18n/utils";
import { API_URL } from "@/lib/api";
import { verifySession } from "@/lib/session";
import { COPY_SUFFIX_REGEX, getNextCopyName } from "@/lib/utils";
import type { CreateEventFormDto } from "@/types/forms";

/**
 * Form with its open and close date-times already resolved to ISO strings.
 * They have to be resolved in the browser, since a server action would apply the server's timezone
 */
export type EventFormPayload = Omit<
  CreateEventFormDto,
  "openDate" | "closeDate" | "openTime" | "closeTime"
> & {
  openDate: string | null;
  closeDate: string | null;
};

/**
 * Companions only apply to the registration form. The limit is sent only when they are allowed,
 * since its hidden field may hold an invalid value
 */
function getCompanionsPayload(form: Partial<EventFormPayload>) {
  if (form.allowCompanions === undefined) {
    return {};
  }
  return form.isFirstForm === true && form.allowCompanions
    ? { allowCompanions: true, maxCompanions: form.maxCompanions }
    : { allowCompanions: false };
}

export async function createEventForm(
  eventUuid: string,
  form: EventFormPayload,
) {
  const session = await verifySession();

  if (session == null) {
    return {
      success: false,
      error: { key: "unauthorized" as EventDetailsKey },
    };
  }

  const response = await fetch(`${API_URL}/events/${eventUuid}/forms`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session.bearerToken}`,
    },
    body: JSON.stringify({
      name: form.name,
      description: form.description,
      openDate: form.openDate,
      closeDate: form.closeDate,
      attributes: form.attributes,
      isFirstForm: form.isFirstForm,
      isOpen: form.isOpen,
      openCondition: form.openCondition,
      closeOnParticipantsLimit: form.closeOnParticipantsLimit,
      ...getCompanionsPayload(form),
    }),
  });

  if (!response.ok) {
    const error = (await response.json()) as {
      message?: string | string[];
    };
    console.error(
      `[createEventForm action] Failed to create event form for event ${eventUuid}:`,
      error,
    );
    const errorMessages = [error.message ?? []]
      .flat()
      .filter(Boolean)
      .join("\n");

    return {
      success: false,
      error: errorMessages
        ? {
            message: errorMessages,
          }
        : {
            key: "httpError" as EventDetailsKey,
            values: {
              status: response.status,
              statusText: response.statusText,
            },
          },
    };
  }

  return { success: true };
}

export async function updateEventForm(
  eventUuid: string,
  formUuid: string,
  form: Partial<EventFormPayload>,
) {
  const session = await verifySession();

  if (session == null) {
    return {
      success: false,
      error: { key: "unauthorized" },
    };
  }

  const response = await fetch(
    `${API_URL}/events/${eventUuid}/forms/${formUuid}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.bearerToken}`,
      },
      body: JSON.stringify({
        name: form.name,
        description: form.description,
        openDate: form.openDate,
        closeDate: form.closeDate,
        attributes: form.attributes,
        isFirstForm: form.isFirstForm,
        isOpen: form.isOpen,
        openCondition: form.openCondition,
        closeOnParticipantsLimit: form.closeOnParticipantsLimit,
        ...getCompanionsPayload(form),
      }),
    },
  );

  if (!response.ok) {
    const error = (await response.json()) as {
      message?: string | string[];
    };
    console.error(
      `[updateEventForm action] Failed to update event form ${formUuid} for event ${eventUuid}:`,
      error,
    );
    const errorMessages = [error.message ?? []]
      .flat()
      .filter(Boolean)
      .join("\n");

    return {
      success: false,
      error: errorMessages
        ? {
            message: errorMessages,
          }
        : {
            key: "httpError" as EventDetailsKey,
            values: {
              status: response.status,
              statusText: response.statusText,
            },
          },
    };
  }

  return { success: true };
}

export async function reorderForms(eventUuid: string, orderedIds: string[]) {
  const session = await verifySession();

  if (session == null) {
    return { success: false, error: { key: "unauthorized" } };
  }

  //TODO: as soon as backend exposes an endpoint for reordering block attributes, replace this with a single request
  const results = await Promise.all(
    orderedIds.map(async (id, index) =>
      fetch(`${API_URL}/events/${eventUuid}/forms/${id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.bearerToken}`,
        },
        body: JSON.stringify({ order: index }),
      }),
    ),
  );

  const failed = results.find((r) => !r.ok);
  if (failed !== undefined) {
    console.error(
      `[reorderForms action] Failed to reorder forms for event ${eventUuid}`,
    );
    return {
      success: false,
      error: {
        key: "httpError" as EventDetailsKey,
        values: {
          status: failed.status,
          statusText: failed.statusText,
        },
      },
    };
  }

  return { success: true };
}

export async function deleteEventForm(eventUuid: string, formUuid: string) {
  const session = await verifySession();

  if (session == null) {
    return {
      success: false,
      error: { key: "unauthorized" as EventDetailsKey },
    };
  }

  const response = await fetch(
    `${API_URL}/events/${eventUuid}/forms/${formUuid}`,
    {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${session.bearerToken}`,
      },
    },
  );

  if (!response.ok) {
    const error = (await response.json()) as unknown;
    console.error(
      `[deleteEventForm action] Failed to delete event form ${formUuid} for event ${eventUuid}:`,
      error,
    );
    return {
      success: false,
      error: {
        key: "httpError" as EventDetailsKey,
        values: {
          status: response.status,
          statusText: response.statusText,
        },
      },
    };
  }

  return { success: true };
}

export async function duplicateEventForm(
  eventUuid: string,
  formUuid: string,
  sourceName: string,
) {
  const session = await verifySession();

  if (session == null) {
    return { success: false };
  }

  const existingResponse = await fetch(
    `${API_URL}/events/${eventUuid}/forms?name=${encodeURIComponent(sourceName.replace(COPY_SUFFIX_REGEX, ""))}&take=100`,
    { headers: { Authorization: `Bearer ${session.bearerToken}` } },
  );
  if (!existingResponse.ok) {
    console.warn(
      `[duplicateEventForm action] Failed to fetch existing form names for event ${eventUuid}, the copy number may repeat:`,
      await existingResponse.text(),
    );
  }
  const existing = existingResponse.ok
    ? (
        (await existingResponse.json()) as {
          data: { name: string }[];
        }
      ).data
    : [];
  const newName = getNextCopyName(
    sourceName,
    existing.map((item) => item.name),
    (await getLocale()) === "en",
  );

  const response = await fetch(
    `${API_URL}/events/${eventUuid}/forms/${formUuid}/duplicate`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.bearerToken}`,
      },
      body: JSON.stringify({ name: newName }),
    },
  );

  if (!response.ok) {
    console.error(
      `[duplicateEventForm action] Failed to duplicate form ${formUuid} for event ${eventUuid}:`,
      await response.text(),
    );
    return { success: false };
  }

  return { success: true };
}

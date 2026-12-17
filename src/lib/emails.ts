import type { useTranslations } from "next-intl";

type EmailTriggersKey = Parameters<
  ReturnType<typeof useTranslations<"EmailTriggers">>
>[0];

export interface EmailTrigger {
  name: EmailTriggersKey;
  description: EmailTriggersKey;
  value: string;
}

export const EMAIL_TRIGGERS: readonly EmailTrigger[] = [
  {
    name: "participantRegistration",
    description: "participantRegistrationDesc",
    value: "PARTICIPANT_REGISTERED",
  },
  {
    name: "participantRemoval",
    description: "participantRemovalDesc",
    value: "PARTICIPANT_DELETED",
  },
  {
    name: "formSubmission",
    description: "formSubmissionDesc",
    value: "FORM_FILLED",
  },
  {
    name: "manual",
    description: "manualDesc",
    value: "MANUAL",
  },
];

/**
 * The dashboard can't configure this trigger yet, so it isn't offered for new templates.
 * Existing templates that use it can be displayed and edited, and they keep their configuration.
 */
export const ATTRIBUTE_CHANGED_TRIGGER: EmailTrigger = {
  name: "attributeChange",
  description: "attributeChangeDesc",
  value: "ATTRIBUTE_CHANGED",
};

/** Every trigger a stored template can have, including the ones not offered for new templates */
export const ALL_EMAIL_TRIGGERS: readonly EmailTrigger[] = [
  ...EMAIL_TRIGGERS,
  ATTRIBUTE_CHANGED_TRIGGER,
];

/** Delivery statuses used in the email send history filters */
export const EMAIL_HISTORY_STATUS_FILTER_VALUES = [
  "sent",
  "pending",
  "failed",
] as const;

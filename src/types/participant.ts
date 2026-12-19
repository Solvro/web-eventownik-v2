import type { PublicFormAttribute } from "./attributes";
import type { PaginationMeta } from "./common";

export interface Participant {
  uuid: string;
  email: string;
  createdAt: string;
  attributes: {
    uuid: string;
    name: string;
    /** Raw JSON value: booleans for checkboxes and string arrays for multiSelect and block */
    value: string | number | boolean | string[] | null;
    createdAt: string;
    updatedAt: string;
  }[];
  emails: {
    uuid: string;
    status: string;
    sendAt: string;
    name: string;
    content: string;
    trigger: string;
    triggerValue: string;
  }[];
  /** Whether GDPR consent was recorded (given when registering through the form) */
  gdprConsent?: boolean;
  /** ISO date of the GDPR consent, null when none was recorded */
  gdprConsentAt?: string | null;
}

/** TODO: Public participant endpoint has a different attribute response shape.
 * Remove after backend fixes the issue and use Participant interface instead
 */
export interface PublicParticipant {
  uuid: string;
  email: string;
  eventUuid: string;
  createdAt: string;
  updatedAt?: string;
  attributes: {
    uuid: string;
    participantUuid: string;
    attributeUuid: string;
    value: string | number;
    createdAt: string;
    updatedAt: string;
    attribute: PublicFormAttribute;
  }[];
}

export interface GetParticipantsResponse {
  data: Participant[];
  meta: PaginationMeta;
}

export interface FlattenedParticipant extends Omit<
  Participant,
  "attributes" | "emails"
> {
  mode: "edit" | "view";
  wasExpanded: boolean;
  [attributeUuid: string]: ParticipantAttributeValueType;
}

export type ParticipantAttributeValueType =
  | string
  | number
  | boolean
  | Date
  | null
  | undefined;

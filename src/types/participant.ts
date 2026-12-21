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
  /** The participant who registered this one as their companion, null when registered on their own */
  companionOf?: ParticipantReference | null;
  /** Companions registered together with this participant */
  companions?: ParticipantReference[];
  /** Whether GDPR consent was recorded (given when registering through the form) */
  gdprConsent?: boolean;
  /** ISO date of the GDPR consent, null when none was recorded */
  gdprConsentAt?: string | null;
}

export interface ParticipantReference {
  uuid: string;
  email: string;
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
    value: string | number | boolean | string[] | null;
    createdAt: string;
    updatedAt: string;
    attribute: PublicFormAttribute;
  }[];
  /** Companions registered together with this participant, who fills in later forms for them */
  companions?: PublicParticipant[];
}

export interface GetParticipantsResponse {
  data: Participant[];
  meta: PaginationMeta;
}

export interface FlattenedParticipant extends Omit<
  Participant,
  "attributes" | "emails" | "companionOf" | "companions"
> {
  /** Email of the participant who registered this one as their companion */
  companionOfEmail?: string | null;
  /** Comma-separated emails of the companions registered by this participant */
  companionEmails?: string;
  mode: "edit" | "view";
  wasExpanded: boolean;
  [attributeUuid: string]: ParticipantAttributeValueType;
}

export type ParticipantAttributeValueType =
  | string
  | string[]
  | number
  | boolean
  | Date
  | null
  | undefined;

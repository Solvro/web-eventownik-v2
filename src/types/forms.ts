import type { PublicFormAttribute } from "./attributes";

export type OpenCondition = "ON_DATE" | "MANUAL";

export interface EventForm {
  uuid: string;
  name: string;
  isEditable: boolean;
  openDate: string | null;
  closeDate: string | null;
  description: string;
  eventUuid: string;
  isOpen: boolean;
  openCondition: OpenCondition;
  /** Only applies to the registration form: whether it closes once the event participants limit is reached */
  closeOnParticipantsLimit: boolean;
  order: number | null;
  /** Registration form only: participants can register companions */
  allowCompanions: boolean;
  /** Maximum number of companions per registration */
  maxCompanions: number;
  createdAt: string;
  updatedAt: string;
  formDefinitions: FormDefinition[];
}

export interface CreateEventFormDto {
  name: string;
  slug?: string;
  description?: string;
  openDate: Date | null;
  closeDate: Date | null;
  openTime: string;
  closeTime: string;
  openCondition?: OpenCondition;
  order?: number;
  attributes: FormAttribute[];
  isFirstForm?: boolean;
  isOpen?: boolean;
  closeOnParticipantsLimit?: boolean;
  allowCompanions?: boolean;
  maxCompanions?: number;
}

export interface FormAttribute {
  attributeUuid: string;
  isRequired: boolean;
  order: number;
}

export interface FormDefinition {
  formUuid: string;
  isRequired: boolean;
  order: number;
  attribute: PublicFormAttribute;
}

export type PublicFormDefinition = Omit<FormDefinition, "attribute"> & {
  attribute: PublicFormAttribute | null;
};

export type PublicEventForm = Omit<EventForm, "formDefinitions"> & {
  formDefinitions: PublicFormDefinition[];
};

export interface GetPublicFormResponse {
  uuid: string;
  name: string;
  isEditable: boolean;
  createdAt: string;
  updatedAt: string;
  openDate: string | null;
  closeDate: string | null;
  description: string;
  eventUuid: string;
  isOpen: boolean;
  openCondition: string;
  formDefinitions: FormDefinition[];
}

export interface CompleteEventForm {
  name: string;
  description: string;
  isFirstForm: boolean;
  isOpen: boolean;
  slug: string;
  openDate: Date;
  closeDate: Date;
  openTime: string;
  closeTime: string;
  openCondition: OpenCondition;
  closeOnParticipantsLimit: boolean;
  attributes: FormAttribute[];
  allowCompanions: boolean;
  maxCompanions: number;
}

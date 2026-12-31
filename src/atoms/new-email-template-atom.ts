"use client";

import { atom } from "jotai";

import type { EmailAttachmentItem } from "@/types/emails";

export interface NewEventEmailTemplate {
  name: string;
  content: string;
  trigger: string;
  triggerValue: string | null;
  triggerValue2?: string | null;
  attachments: EmailAttachmentItem[];
}

export const newEventEmailTemplateAtom = atom<NewEventEmailTemplate>({
  name: "",
  content: "",
  trigger: "MANUAL",
  triggerValue: null,
  triggerValue2: null,
  attachments: [],
});

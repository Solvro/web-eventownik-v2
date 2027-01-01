"use client";

import { createUsePuck } from "@puckeditor/core";

import { EmailAttachmentsField } from "@/components/email-attachments-field";
import type { EmailAttachments } from "@/hooks/use-email-attachments";
import type { PuckConfig } from "@/types/editor";

const usePuck = createUsePuck<PuckConfig>();

/**
 * Attachments of the edited template, shown under its settings when no block is selected.
 * They are kept outside of the Puck data, so undo can't bring back files deleted on the backend.
 */
export function AttachmentsPanel({
  attachments,
  disabled,
}: {
  attachments: EmailAttachments;
  disabled: boolean;
}) {
  const isBlockSelected = usePuck((s) => s.selectedItem !== null);

  if (isBlockSelected) {
    return null;
  }

  return (
    <EmailAttachmentsField
      attachments={attachments}
      disabled={disabled}
      className="w-58.5 p-4"
    />
  );
}

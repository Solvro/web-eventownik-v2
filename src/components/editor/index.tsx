"use client";

import { Puck } from "@puckeditor/core";
import { useLocale, useTranslations } from "next-intl";

import { PuckComposition } from "@/components/editor/composition";
import { getPuckConfig } from "@/components/editor/config";
import { createOverrides } from "@/components/editor/overrides";
import type { MessageTag } from "@/lib/message-tags";
import type { Attribute } from "@/types/attributes";
import type { PuckData, PuckEventData, PuckMutationData } from "@/types/editor";
import type { EmailAttachment } from "@/types/emails";
import type { EventForm } from "@/types/forms";

interface BlockEditorProps {
  initialData: Partial<PuckData>;
  tags: MessageTag[];
  forms: Pick<EventForm, "uuid" | "name">[];
  attributes: Pick<Attribute, "uuid" | "name">[];
  mutationData: PuckMutationData;
  eventData: PuckEventData;
  /** Attachments of the edited template */
  savedAttachments?: EmailAttachment[];
}

// Render Puck editor
function Editor({
  initialData,
  tags,
  forms,
  attributes,
  mutationData,
  eventData,
  savedAttachments = [],
}: BlockEditorProps) {
  const t = useTranslations("Editor");
  const tEmailTriggers = useTranslations("EmailTriggers");
  const tMessageTags = useTranslations("MessageTags");

  const locale = useLocale();
  const config = getPuckConfig({
    tags,
    forms,
    attributes,
    eventData,
    t,
    tEmailTriggers,
    tMessageTags,
  });

  return (
    <Puck
      key={locale} // Re-render on locale change to refresh email editor translations
      config={config}
      data={initialData}
      overrides={{
        ...createOverrides(t),
        iframe: ({ children, document }) => {
          if (document !== undefined) {
            document.body.style.backgroundColor = "white";
            document.body.style.color = "black";
            document.body.style.fontFamily = "Arial, Helvetica, sans-serif";
          }
          // eslint-disable-next-line react/jsx-no-useless-fragment
          return <>{children}</>;
        },
      }}
    >
      <PuckComposition
        mutationData={mutationData}
        savedAttachments={savedAttachments}
      />
    </Puck>
  );
}

export { Editor };

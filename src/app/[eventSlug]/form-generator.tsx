"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { getEventBlockAttributeBlocks } from "@/app/[eventSlug]/utils";
import { ParticipantForm } from "@/components/participant-form";
import type {
  CompanionFormSubmission,
  CompanionsConfig,
  FormFile,
} from "@/components/participant-form";
import type { EventDetailsKey } from "@/i18n/utils";
import { FileUploadError, createFileUploader } from "@/lib/file-uploader";
import type { Block } from "@/types/blocks";
import type { FormDefinition } from "@/types/forms";
import type { PublicParticipant } from "@/types/participant";

import { submitParticipantForm, uploadFormFile } from "./actions";

export function FormGenerator({
  formDefinitions,
  userData,
  originalEventBlocks,
  formUuid,
  eventSlug,
  userSlug,
  termsLink,
  editMode,
  companions,
}: {
  formDefinitions: FormDefinition[];
  userData?: PublicParticipant;
  originalEventBlocks: Block[];
  formUuid: string;
  eventSlug: string;
  userSlug?: string;
  termsLink?: string | null;
  editMode: boolean;
  companions?: CompanionsConfig;
}) {
  const [eventBlocks, setEventBlocks] = useState(originalEventBlocks);
  const currentBlocksRef = useRef<Block[]>(originalEventBlocks);
  const isMounted = useRef(true);
  const fileUploader = useMemo(
    () =>
      createFileUploader(async (file) =>
        uploadFormFile(eventSlug, formUuid, file),
      ),
    [eventSlug, formUuid],
  );

  useEffect(() => {
    isMounted.current = true;

    async function updateBlocksData() {
      const blockAttributes = formDefinitions
        .map((definition) => definition.attribute)
        .filter((attribute) => attribute.type === "block");
      if (blockAttributes.length === 0) {
        return;
      }

      try {
        const blocks = await Promise.all(
          blockAttributes.map(async (attribute) =>
            getEventBlockAttributeBlocks(eventSlug, attribute.uuid),
          ),
        );

        const updatedBlocks = blocks.filter((block) => block != null);

        if (
          isMounted.current &&
          JSON.stringify(currentBlocksRef.current) !== JSON.stringify(blocks)
        ) {
          currentBlocksRef.current = updatedBlocks;
          setEventBlocks(updatedBlocks);
        }
      } finally {
        if (isMounted.current) {
          setTimeout(updateBlocksData, 1000);
        }
      }
    }

    void updateBlocksData();

    return () => {
      isMounted.current = false;
    };
  }, [eventSlug, formDefinitions]);

  async function uploadFiles(files: FormFile[]) {
    const fileTokens: Record<string, string> = {};
    for (const { attributeUuid, file } of files) {
      fileTokens[attributeUuid] = await fileUploader.getToken(file);
    }
    return fileTokens;
  }

  async function handleSubmit(
    values: Record<string, unknown>,
    files: FormFile[],
    submittedCompanions: CompanionFormSubmission[],
  ) {
    try {
      const fileTokens = await uploadFiles(files);
      const companionSubmissions = [];
      for (const {
        files: companionFiles,
        ...companion
      } of submittedCompanions) {
        companionSubmissions.push({
          ...companion,
          fileTokens: await uploadFiles(companionFiles),
        });
      }

      const result = await submitParticipantForm({
        values,
        formUuid,
        eventUuid: eventSlug,
        participantSlug: userSlug,
        fileTokens,
        companions: companionSubmissions,
      });
      if (!result.success && result.error === undefined) {
        // No response, so the submission may have been saved and used the files
        fileUploader.reset();
      }
      return result;
    } catch (error) {
      if (error instanceof FileUploadError) {
        const key: EventDetailsKey =
          error.status === 429 ? "fileUploadThrottled" : "fileUploadFailed";
        return { success: false, error: { key } };
      }
      fileUploader.reset();
      throw error;
    }
  }

  return (
    <ParticipantForm
      formDefinitions={formDefinitions}
      onSubmit={handleSubmit}
      userData={userData}
      eventBlocks={eventBlocks}
      editMode={editMode}
      includeEmail={!editMode}
      companions={companions}
      includeGdpr={!editMode}
      includeTerms={!editMode && termsLink != null}
      eventSlug={eventSlug}
      termsLink={termsLink}
    />
  );
}

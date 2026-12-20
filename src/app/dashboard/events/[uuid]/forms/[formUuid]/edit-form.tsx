"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader, Save } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { AttributesReorder } from "@/components/attributes-manager";
import {
  EventFormGeneralInfoSchema,
  GeneralInfoForm,
} from "@/components/forms/event-form/general-info-form";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { UnsavedChangesAlert } from "@/components/unsaved-changes-alert";
import { useToast } from "@/hooks/use-toast";
import { useUnsavedForm } from "@/hooks/use-unsaved";
import { translateOrFallback } from "@/i18n/utils";
import {
  getDefaultFormDates,
  resolveFormDateTime,
} from "@/lib/event-form-utils";
import type { Attribute } from "@/types/attributes";
import type { EventForm, FormAttribute } from "@/types/forms";

import { updateEventForm } from "../actions";

interface EventFormEditFormProps {
  eventUuid: string;
  formToEdit: EventForm;
  eventAttributes: Attribute[];
  isFirstForm: boolean;
}

function EventFormEditForm({
  eventUuid,
  formToEdit,
  eventAttributes,
  isFirstForm,
}: EventFormEditFormProps) {
  const [includedAttributes, setIncludedAttributes] = useState<FormAttribute[]>(
    formToEdit.formDefinitions
      .toSorted((a, b) => a.order - b.order)
      .map((definition) => ({
        attributeUuid: definition.attribute.uuid,
        isRequired: definition.isRequired,
        order: definition.order,
      })),
  );
  const form = useForm<z.infer<typeof EventFormGeneralInfoSchema>>({
    resolver: zodResolver(EventFormGeneralInfoSchema),
    defaultValues: {
      name: formToEdit.name,
      description: formToEdit.description,
      ...getDefaultFormDates(
        formToEdit.openDate === null ? null : new Date(formToEdit.openDate),
        formToEdit.closeDate === null ? null : new Date(formToEdit.closeDate),
      ),
      isFirstForm,
      isOpen: formToEdit.isOpen,
      closeOnParticipantsLimit: formToEdit.closeOnParticipantsLimit,
      openCondition: formToEdit.openCondition,
      allowCompanions: formToEdit.allowCompanions,
      maxCompanions: formToEdit.maxCompanions,
    },
  });
  const { toast } = useToast();
  const t = useTranslations("Dashboard");
  const tEventDetails = useTranslations("EventDetails");

  const { isGuardActive, onCancel, onConfirm } = useUnsavedForm(
    form.formState.isDirty,
  );

  async function onSubmit(values: z.infer<typeof EventFormGeneralInfoSchema>) {
    try {
      const result = await updateEventForm(eventUuid, formToEdit.uuid, {
        ...values,
        // Resolved here, so the dates use the browser's timezone instead of the server's
        openDate: resolveFormDateTime(
          values.openCondition,
          values.openDate,
          values.openTime,
        ),
        closeDate: resolveFormDateTime(
          values.openCondition,
          values.closeDate,
          values.closeTime,
        ),
        attributes: includedAttributes,
      });

      if (result.success) {
        toast({
          title: t("formChangesSaved"),
        });
        form.reset(values);
      } else {
        toast({
          title: t("failedToSaveFormChanges"),
          description:
            result.error?.message ??
            translateOrFallback(
              tEventDetails,
              result.error?.key,
              result.error?.values,
            ),
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Error updating event form:", error);
      toast({
        title: t("failedToSaveFormChanges"),
        description: t("formUpdateError"),
        variant: "destructive",
      });
    }
  }

  return (
    <Form {...form}>
      <UnsavedChangesAlert
        active={isGuardActive}
        onCancel={onCancel}
        onConfirm={onConfirm}
      />
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="space-y-8"
        // The schema validates the fields, with translated messages
        noValidate
      >
        <div className="flex max-w-xl flex-col gap-8">
          <GeneralInfoForm />
          <AttributesReorder
            attributes={eventAttributes}
            includedAttributes={includedAttributes}
            setIncludedAttributes={setIncludedAttributes}
          />
        </div>
        <Button type="submit" variant="eventDefault">
          {form.formState.isSubmitting ? (
            <Loader className="animate-spin" />
          ) : (
            <Save />
          )}{" "}
          {t("save")}
        </Button>
      </form>
    </Form>
  );
}

export { EventFormEditForm };

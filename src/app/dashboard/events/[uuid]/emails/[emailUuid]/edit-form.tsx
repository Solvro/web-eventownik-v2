"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader, Save, Text, Zap } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { WysiwygEditor } from "@/components/editor";
import { EmailAttachmentsField } from "@/components/email-attachments-field";
import { TriggerTypeExplanation } from "@/components/trigger-type-explanation";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { UnsavedChangesAlert } from "@/components/unsaved-changes-alert";
import { useEmailAttachments } from "@/hooks/use-email-attachments";
import { useToast } from "@/hooks/use-toast";
import { useUnsavedForm } from "@/hooks/use-unsaved";
import { translateOrFallback } from "@/i18n/utils";
import { toEmailAttachmentItems } from "@/lib/email-attachments";
import { EMAIL_TRIGGERS } from "@/lib/emails";
import {
  getAttributeTags,
  getFormTags,
  getTicketTags,
} from "@/lib/message-tags/tag-builders";
import { setupSuggestions } from "@/lib/message-tags/tag-suggestions";
import type { Attribute } from "@/types/attributes";
import type { SingleEventEmail } from "@/types/emails";
import type { EventForm } from "@/types/forms";
import type { Ticket } from "@/types/tickets";

import { getTitlePlaceholder } from "../(steps)/message-content";
import { updateEventEmail } from "../actions";

const EventEmailEditFormSchema = z
  .object({
    trigger: z.enum(
      EMAIL_TRIGGERS.map((t) => t.value) as [string, ...string[]],
    ),
    triggerValue: z.string().optional(),
    triggerValue2: z.string().optional(),
    name: z.string().nonempty({ message: "subjectRequired" }),
    content: z.string().refine((value) => value.trim() !== "<p></p>", {
      message: "bodyRequired",
    }),
  })
  .refine(
    (data) => {
      if (data.trigger === "FORM_FILLED") {
        return data.triggerValue !== undefined && data.triggerValue !== "";
      }
      // NOTE: Commented out because this trigger is not yet implemented on the backend.
      // Uncomment when the backend supports this feature.
      // if (data.trigger === "ATTRIBUTE_CHANGED") {
      //   return (
      //     (data.triggerValue !== undefined && data.triggerValue !== "") ||
      //     (data.triggerValue2 !== undefined && data.triggerValue2 !== "")
      //   );
      // }
      return true;
    },
    {
      message: "triggerRequiresConfiguration",
      path: ["triggerValue"],
    },
  );

type EventEmailEditFormErrors = "subjectRequired" | "bodyRequired";

function TriggerConfigurationInputs({
  // NOTE: eventAttributes is prefixed with underscore because the attribute_changed trigger
  // which uses it is not yet implemented on the backend. Rename back when the backend supports this feature.
  eventAttributes: _eventAttributes,
  eventForms,
  trigger,
  form,
}: {
  eventAttributes: Attribute[];
  eventForms: EventForm[];
  trigger: string;
  form: ReturnType<typeof useForm<z.infer<typeof EventEmailEditFormSchema>>>;
}) {
  const target = EMAIL_TRIGGERS.find((t) => t.value === trigger);
  const t = useTranslations("EventDetails");

  if (target === undefined) {
    return null;
  }

  switch (target.value) {
    case "PARTICIPANT_REGISTERED":
    case "PARTICIPANT_DELETED":
    case "MANUAL": {
      return (
        <p className="text-muted-foreground my-2 text-sm">
          {t("triggerNoAdditionalConfiguration")}
        </p>
      );
    }
    case "FORM_FILLED": {
      return (
        <div className="flex flex-col gap-4">
          <FormField
            control={form.control}
            name="triggerValue"
            render={({ field }) => (
              <FormItem className="space-y-3">
                <FormLabel>{t("form")}</FormLabel>
                <Select
                  onValueChange={field.onChange}
                  defaultValue={field.value}
                >
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder={t("selectForm")} />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {eventForms.map((eventForm) => (
                      <SelectItem key={eventForm.uuid} value={eventForm.uuid}>
                        {eventForm.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormItem>
            )}
          />
        </div>
      );
    }
    // NOTE: Commented out because this trigger is not yet implemented on the backend.
    // Uncomment when the backend supports this feature.
    // case "ATTRIBUTE_CHANGED": {
    //   return null;
    // return (
    //   <div className="flex flex-col gap-2">
    //     <FormField
    //       control={form.control}
    //       name="triggerValue"
    //       render={({ field }) => (
    //         <FormItem className="space-y-3">
    //           <FormLabel>Atrybut</FormLabel>
    //           <Select
    //             onValueChange={field.onChange}
    //             defaultValue={field.value}
    //           >
    //             <FormControl>
    //               <SelectTrigger>
    //                 <SelectValue placeholder="Wybierz atrybut" />
    //               </SelectTrigger>
    //             </FormControl>
    //             <SelectContent>
    //               {eventAttributes.map((attribute) => (
    //                 <SelectItem
    //                   key={attribute.uuid}
    //                   value={String(attribute.uuid)}
    //                 >
    //                   {attribute.name}
    //                 </SelectItem>
    //               ))}
    //             </SelectContent>
    //           </Select>
    //           <FormMessage />
    //         </FormItem>
    //       )}
    //     />
    //     <FormField
    //       control={form.control}
    //       name="triggerValue2"
    //       render={({ field }) => (
    //         <FormItem className="space-y-3">
    //           <FormLabel>Wyzwalająca wartość atrybutu</FormLabel>
    //           <FormControl>
    //             <Input type="text" placeholder="tak" {...field} />
    //           </FormControl>
    //           <FormMessage />
    //         </FormItem>
    //       )}
    //     />
    //   </div>
    // );
  }
}

function EventEmailEditForm({
  eventUuid,
  eventAttributes,
  eventForms,
  eventTickets,
  emailToEdit,
}: {
  eventUuid: string;
  eventAttributes: Attribute[];
  eventForms: EventForm[];
  eventTickets: Ticket[];
  emailToEdit: SingleEventEmail;
}) {
  const t = useTranslations("EventDetails");
  const tEmailTr = useTranslations("EmailTriggers");
  const tMessageTags = useTranslations("MessageTags");

  const form = useForm<z.infer<typeof EventEmailEditFormSchema>>({
    resolver: zodResolver(EventEmailEditFormSchema),
    defaultValues: {
      trigger: emailToEdit.trigger,
      triggerValue: emailToEdit.triggerConfig?.formUuid ?? "",
      triggerValue2: "",
      name: emailToEdit.name,
      content: emailToEdit.content,
    },
  });
  const { toast } = useToast();

  const [attachmentItems, setAttachmentItems] = useState(() =>
    toEmailAttachmentItems(emailToEdit.attachments),
  );
  const attachments = useEmailAttachments({
    eventUuid,
    items: attachmentItems,
    setItems: setAttachmentItems,
    savedAttachments: emailToEdit.attachments,
  });

  const { isGuardActive, onCancel, onConfirm } = useUnsavedForm(
    form.formState.isDirty || attachments.isDirty,
  );

  async function onSubmit(values: z.infer<typeof EventEmailEditFormSchema>) {
    const attachmentsResult = await attachments.getIdsForSave();
    if (!attachmentsResult.success) {
      toast({
        title: t("templateSaveFailed"),
        description: t("attachmentsUploadFailed"),
        variant: "destructive",
      });
      return;
    }

    const updatedMail = {
      ...values,
      triggerValue:
        values.triggerValue === "" || values.triggerValue === undefined
          ? null
          : values.triggerValue,
      // NOTE: Simple emails have no schema
      schema: null,
      attachmentIds: attachmentsResult.attachmentIds,
    };
    const result = await updateEventEmail({
      eventUuid,
      // TODO(v3): Replace with uuid when backend fixes the response properties
      mailUuid: emailToEdit.id,
      emailTemplate: updatedMail,
    });

    if (result.success) {
      toast({
        title: t("templateSaved"),
      });
      form.reset(values);
      attachments.markSaved(attachmentsResult.attachmentIds);
    } else {
      toast({
        title: t("templateSaveFailed"),
        description: translateOrFallback(
          t,
          result.error?.key,
          result.error?.values,
        ),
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
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
        <div className="flex items-center gap-4 rounded-md bg-(--event-primary-color)/10 p-4 text-2xl font-semibold">
          <div className="border-foreground rounded-full border p-2">
            <Zap />
          </div>
          <h2>{t("trigger")}</h2>
        </div>
        <h3 className="font-semibold">{t("chooseTriggerType")}</h3>
        <div className="flex flex-col justify-between gap-4 lg:flex-row">
          <FormField
            control={form.control}
            name="trigger"
            render={({ field }) => (
              <FormItem className="space-y-3">
                <FormControl>
                  <RadioGroup
                    onValueChange={field.onChange}
                    defaultValue={field.value}
                    className="flex w-50 max-w-full flex-col space-y-1"
                  >
                    {EMAIL_TRIGGERS.map((trigger) => (
                      <FormItem
                        className="flex items-center space-y-0 space-x-3"
                        key={trigger.value}
                      >
                        <FormControl>
                          <RadioGroupItem
                            value={trigger.value}
                            onClick={() => {
                              form.clearErrors();
                            }}
                          />
                        </FormControl>
                        <FormLabel>{tEmailTr(trigger.name)}</FormLabel>
                      </FormItem>
                    ))}
                  </RadioGroup>
                </FormControl>
              </FormItem>
            )}
          />
          {form.watch("trigger") && (
            <TriggerTypeExplanation trigger={form.getValues("trigger")} />
          )}
        </div>
        <div className="bg-muted/25 h-px w-full" />
        <div className="flex min-h-54 flex-col gap-4">
          <h2 className="font-semibold">{t("configureTrigger")}</h2>
          <FormMessage className="text-sm text-red-500">
            {form.formState.errors.triggerValue == null
              ? ""
              : t("triggerRequiresConfiguration")}
          </FormMessage>
          <div className="flex flex-col gap-8">
            <TriggerConfigurationInputs
              trigger={form.getValues("trigger")}
              eventAttributes={eventAttributes}
              eventForms={eventForms}
              form={form}
            />
          </div>
          <div className="flex items-center gap-4 rounded-md bg-(--event-primary-color)/10 p-4 text-2xl font-semibold">
            <div className="border-foreground rounded-full border p-2">
              <Text />
            </div>
            <h2>{t("messageContent")}</h2>
          </div>
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("messageSubject")}</FormLabel>
                <FormControl>
                  <Input
                    type="text"
                    placeholder={getTitlePlaceholder(
                      form.getValues("trigger"),
                      t,
                    )}
                    {...field}
                  />
                </FormControl>
                <FormMessage className="text-sm text-red-500">
                  {translateOrFallback(
                    t,
                    form.formState.errors.name
                      ?.message as EventEmailEditFormErrors,
                  )}
                </FormMessage>
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="content"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  {t("messageBody")}
                  <span className="text-muted-foreground ml-2 text-xs">
                    {t("useShiftEnterHint")}
                  </span>
                </FormLabel>
                <WysiwygEditor
                  content={form.getValues("content")}
                  onChange={field.onChange}
                  extensions={setupSuggestions(
                    [
                      ...getAttributeTags(eventAttributes, tMessageTags),
                      ...getFormTags(eventForms, tMessageTags),
                      ...getTicketTags(eventTickets, tMessageTags),
                    ],
                    tMessageTags,
                  )}
                  isEmailEditor
                  placeholder={t("writeMessage")}
                />
                <FormMessage className="text-sm text-red-500">
                  {translateOrFallback(
                    t,
                    form.formState.errors.content
                      ?.message as EventEmailEditFormErrors,
                  )}
                </FormMessage>
              </FormItem>
            )}
          />
          <EmailAttachmentsField
            attachments={attachments}
            disabled={form.formState.isSubmitting}
          />
        </div>
        <Button
          type="submit"
          variant="eventDefault"
          disabled={form.formState.isSubmitting || attachments.isUploading}
        >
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

export { EventEmailEditForm };

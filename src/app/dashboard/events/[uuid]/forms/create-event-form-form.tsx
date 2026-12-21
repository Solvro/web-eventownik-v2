"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useAtom } from "jotai";
import {
  ArrowLeft,
  ArrowRight,
  BookOpenText,
  Loader2,
  SquarePlus,
  TextIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { SubmitHandler } from "react-hook-form";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { newEventFormAtom } from "@/atoms/new-event-form-atom";
import type { NewEventForm } from "@/atoms/new-event-form-atom";
import { AttributesReorder } from "@/components/attributes-manager";
import {
  EventFormGeneralInfoSchema,
  GeneralInfoForm,
} from "@/components/forms/event-form/general-info-form";
import { FormContainer } from "@/components/forms/form-container";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Form } from "@/components/ui/form";
import { UnsavedChangesAlert } from "@/components/unsaved-changes-alert";
import { useAutoSave } from "@/hooks/use-autosave";
import { useToast } from "@/hooks/use-toast";
import { useUnsavedAtom } from "@/hooks/use-unsaved";
import { translateOrFallback } from "@/i18n/utils";
import { resolveFormDateTime } from "@/lib/event-form-utils";
import { cn } from "@/lib/utils";
import type { Attribute } from "@/types/attributes";
import type { FormAttribute } from "@/types/forms";

import { createEventForm } from "./actions";

type EventFormSchema = z.infer<typeof EventFormGeneralInfoSchema>;

function getGeneralInfoValues(eventForm: NewEventForm): EventFormSchema {
  return {
    name: eventForm.name,
    description: eventForm.description,
    openTime: eventForm.openTime,
    closeTime: eventForm.closeTime,
    openDate: eventForm.openDate,
    closeDate: eventForm.closeDate,
    openCondition: eventForm.openCondition,
    isFirstForm: eventForm.isFirstForm,
    isOpen: eventForm.isOpen,
    closeOnParticipantsLimit: eventForm.closeOnParticipantsLimit,
    allowCompanions: eventForm.allowCompanions,
    maxCompanions: eventForm.maxCompanions,
  };
}

function CreateEventFormForm({
  eventUuid,
  attributes,
}: {
  eventUuid: string;
  attributes: Attribute[];
}) {
  const t = useTranslations("EventDetails");
  const router = useRouter();
  const { toast } = useToast();
  const [newEventForm, setNewEventForm] = useAtom(newEventFormAtom);
  const [currentStep, setCurrentStep] = useState<number>(0);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [alertActive, setAlertActive] = useState(false);
  const [includedAttributes, setIncludedAttributes] = useState<FormAttribute[]>(
    newEventForm.attributes.toSorted((a, b) => a.order - b.order),
  );

  const {
    isDirty,
    isGuardActive,
    onCancel,
    onConfirm,
    reset: resetNewEventForm,
  } = useUnsavedAtom(newEventFormAtom);

  const form = useForm<EventFormSchema>({
    resolver: zodResolver(EventFormGeneralInfoSchema),
    defaultValues: getGeneralInfoValues(newEventForm),
  });

  useAutoSave(setNewEventForm, form);

  const steps: {
    title: string;
    description: string;
    icon: React.ReactNode;
    content: React.ReactNode;
    onSubmit: SubmitHandler<EventFormSchema>;
  }[] = [
    {
      title: t("step", { number: 1 }),
      description: t("basicInformation"),
      icon: <BookOpenText />,
      content: <GeneralInfoForm />,
      onSubmit: () => {
        setCurrentStep(1);
      },
    },
    {
      title: t("step", { number: 2 }),
      description: t("selectAttributes"),
      icon: <TextIcon />,
      content: (
        <AttributesReorder
          attributes={attributes}
          includedAttributes={includedAttributes}
          setIncludedAttributes={setIncludedAttributes}
        />
      ),
      onSubmit: async (values: EventFormSchema) => {
        try {
          const newForm = {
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
          };

          const result = await createEventForm(eventUuid, newForm);

          if (result.success) {
            toast({
              title: t("newFormCreated"),
            });

            form.reset(getGeneralInfoValues(newEventFormAtom.init));
            // After the form, since its autosave writes to the atom. Anything other than the
            // initial value would keep the unsaved changes guard on, which blocks the refresh below
            resetNewEventForm();
            setIncludedAttributes([]);
            setCurrentStep(0);
            setDialogOpen(false);

            setTimeout(() => {
              router.refresh();
            }, 100);
          } else {
            toast({
              title: t("failedToCreateForm"),
              description:
                result.error?.message ??
                translateOrFallback(t, result.error?.key, result.error?.values),
              variant: "destructive",
            });
          }
        } catch {
          toast({
            title: t("failedToCreateForm"),
            description: t("unexpectedError"),
            variant: "destructive",
          });
        }
      },
    },
  ];

  return (
    <Dialog
      open={dialogOpen}
      onOpenChange={(open: boolean) => {
        if (open) {
          setDialogOpen(open);
        } else {
          if (isDirty || isGuardActive) {
            setAlertActive(isDirty || isGuardActive);
          } else {
            setDialogOpen(open);
          }
        }
      }}
    >
      <UnsavedChangesAlert
        active={alertActive}
        setActive={setAlertActive}
        setDialogOpen={setDialogOpen}
        onCancel={onCancel}
        onConfirm={() => {
          setCurrentStep(0);
          form.reset();
          setIncludedAttributes([]);
          onConfirm();
        }}
      />
      <DialogTrigger asChild>
        <Button variant="outline" className="w-full sm:w-fit">
          <SquarePlus className="h-6 w-6" /> {t("createForm")}
        </Button>
      </DialogTrigger>
      <DialogContent className="h-full overflow-y-scroll sm:h-auto sm:max-h-[90vh] sm:overflow-y-auto">
        <DialogHeader className="sr-only">
          <DialogTitle>{t("createForm")}</DialogTitle>
        </DialogHeader>
        <FormContainer
          step={`${(currentStep + 1).toString()}/${steps.length.toString()}`}
          title={steps[currentStep].title}
          description={steps[currentStep].description}
          icon={steps[currentStep].icon}
        >
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(steps[currentStep].onSubmit)}
              className="flex w-full flex-col gap-4"
              // The schema validates the fields, with translated messages
              noValidate
            >
              {steps[currentStep].content}
              <div
                className={cn(
                  "flex w-full flex-row items-center gap-4",
                  currentStep === 0 ? "justify-end" : "justify-between",
                )}
              >
                {currentStep > 0 && (
                  <Button
                    variant="eventGhost"
                    type="button"
                    onClick={() => {
                      setCurrentStep((value) => value - 1);
                    }}
                    disabled={form.formState.isSubmitting}
                  >
                    <ArrowLeft /> {t("back")}
                  </Button>
                )}
                {currentStep === steps.length - 1 ? (
                  <Button
                    type="submit"
                    variant="eventDefault"
                    disabled={form.formState.isSubmitting}
                  >
                    {form.formState.isSubmitting ? (
                      <Loader2 className="animate-spin" />
                    ) : (
                      <SquarePlus />
                    )}{" "}
                    {t("addForm")}
                  </Button>
                ) : (
                  <Button
                    variant="eventGhost"
                    className="mb-4"
                    type="submit"
                    disabled={form.formState.isSubmitting}
                  >
                    {form.formState.isSubmitting ? (
                      <>
                        {t("savingData")} <Loader2 className="animate-spin" />
                      </>
                    ) : (
                      <>
                        {t("next")} <ArrowRight />
                      </>
                    )}
                  </Button>
                )}
              </div>
            </form>
          </Form>
        </FormContainer>
      </DialogContent>
    </Dialog>
  );
}

export { CreateEventFormForm };

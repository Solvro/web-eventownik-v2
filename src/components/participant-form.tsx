"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Turnstile } from "@marsidev/react-turnstile";
import type { TurnstileInstance } from "@marsidev/react-turnstile";
import { Ban, Loader2, UserPlus, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { FieldErrors } from "react-hook-form";
import { useForm } from "react-hook-form";
import { z } from "zod";

import type { SubmitFormError } from "@/app/[eventSlug]/actions";
import {
  AttributeInput,
  OTHER_VALUE_LABEL,
} from "@/components/attribute-input";
import { AttributeInputDrawing } from "@/components/attribute-input-drawing";
import { AttributeInputFile } from "@/components/attribute-input-file";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useToast } from "@/hooks/use-toast";
import { translateOrFallback } from "@/i18n/utils";
import { findOverfilledBlocks } from "@/lib/group-blocks";
import {
  cn,
  getSchemaObjectForPublicAttributes,
  legacyTranslate,
} from "@/lib/utils";
import type { Block } from "@/types/blocks";
import type { FormDefinition } from "@/types/forms";
import type { PublicParticipant } from "@/types/participant";

function getFieldErrorMessage(
  errors: FieldErrors,
  fieldName: string,
): string | undefined {
  const fieldError = Object.entries(errors).find(
    ([key]) => key === fieldName,
  )?.[1];

  if (fieldError == null || typeof fieldError !== "object") {
    return undefined;
  }

  const message = "message" in fieldError ? fieldError.message : undefined;
  return typeof message === "string" ? message : undefined;
}

function removeOtherPrefix(item: string) {
  return item.startsWith(OTHER_VALUE_LABEL)
    ? item.slice(OTHER_VALUE_LABEL.length)
    : item;
}

function normalizeOtherValues(
  values: Record<string, PublicParticipant["attributes"][number]["value"]>,
  formDefinitions: FormDefinition[],
) {
  return Object.fromEntries(
    Object.entries(values).map(([attributeUuid, value]) => {
      const attribute = formDefinitions.find(
        (definition) => definition.attribute.uuid === attributeUuid,
      )?.attribute;

      if (attribute?.config.allowOther !== true) {
        return [attributeUuid, value];
      }

      if (attribute.type === "select" && typeof value === "string") {
        return [attributeUuid, removeOtherPrefix(value)];
      }

      if (attribute.type === "multiSelect" && Array.isArray(value)) {
        return [attributeUuid, value.map((item) => removeOtherPrefix(item))];
      }

      return [attributeUuid, value];
    }),
  );
}

const COMPANION_FIELD_PREFIX = "companion-";
const UUID_LENGTH = 36;
/** Confirmation given for the companions. Only checked in the form, never submitted */
const COMPANIONS_CONSENT_FIELD = "companionsConsent";

/**
 * Companion fields live in the same form under prefixed names, e.g. `companion-2-<attributeUuid>`
 * for a new companion, or `companion-<participantUuid>-<attributeUuid>` for an existing one
 */
function companionFieldName(companionKey: string, name: string) {
  return `${COMPANION_FIELD_PREFIX}${companionKey}-${name}`;
}

/**
 * Shows a field with an error, which can be far below in a form with companions. It can't be
 * focused instead, since the fields are disabled while the form is submitting
 */
function scrollToField(fieldName: string) {
  document
    .querySelector(`[name="${fieldName}"]`)
    ?.scrollIntoView({ behavior: "smooth", block: "center" });
}

/** Form values of the participant's stored answers, under the given field name prefix */
function storedAttributeValues(participant: PublicParticipant, prefix = "") {
  const values: Record<
    string,
    PublicParticipant["attributes"][number]["value"]
  > = {};

  for (const participantAttribute of participant.attributes) {
    // Stored files come back as URLs, which the backend rejects as new values.
    // File inputs stay empty, and new uploads are sent separately as tokens
    if (
      participantAttribute.attribute.type !== "file" &&
      participantAttribute.attribute.type !== "drawing"
    ) {
      const { attribute } = participantAttribute;

      const addOtherPrefix = (value: string) => {
        const hasMatchingOption =
          attribute.config.options?.some(
            (option) => option.trim() === value.trim(),
          ) ?? false;

        return hasMatchingOption ? value : `${OTHER_VALUE_LABEL}${value}`;
      };

      if (
        attribute.config.allowOther === true &&
        attribute.type === "select" &&
        typeof participantAttribute.value === "string"
      ) {
        values[`${prefix}${participantAttribute.attributeUuid}`] =
          addOtherPrefix(participantAttribute.value);
      } else if (
        attribute.config.allowOther === true &&
        attribute.type === "multiSelect" &&
        Array.isArray(participantAttribute.value)
      ) {
        values[`${prefix}${participantAttribute.attributeUuid}`] =
          participantAttribute.value.map((value) => addOtherPrefix(value));
      } else {
        values[`${prefix}${participantAttribute.attributeUuid}`] =
          participantAttribute.value;
      }
    }
  }

  return values;
}

function findBlock(blocks: Block[], blockUuid: string): Block | undefined {
  for (const block of blocks) {
    if (block.uuid === blockUuid) {
      return block;
    }
    const child = findBlock(block.children, blockUuid);
    if (child !== undefined) {
      return child;
    }
  }
  return undefined;
}

/** Block UUIDs of a block attribute value, stored as an array, picked in the form as a string */
function toBlockUuids(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === "string");
  }
  return typeof value === "string" && value !== "" && value !== "null"
    ? [value]
    : [];
}

interface CompanionFormSection {
  /** Part of the field names, unique within the form */
  key: string;
  /** Existing companion (later forms): their UUID, email and stored answers */
  participantId?: string;
  email?: string;
  data?: PublicParticipant;
  /** New companion (registration form): the name of their email field */
  emailField?: string;
  formDefinitions: FormDefinition[];
}

/** Strips the companion prefix from a field or file name, leaving the attribute UUID */
function toAttributeUuid(name: string) {
  return name.startsWith(COMPANION_FIELD_PREFIX)
    ? name.slice(-UUID_LENGTH)
    : name;
}

export interface CompanionsConfig {
  /** Maximum number of companions per registration */
  maxCompanions: number;
  /** Places left in the event, null when it has no participants limit */
  placesLeft: number | null;
}

export interface FormFile {
  attributeUuid: string;
  /** The same object as long as the file isn't changed, also when the form is submitted again */
  file: File;
}

export interface CompanionFormSubmission {
  /** A new companion (registration form) */
  email?: string;
  /** An existing companion of the participant (later forms) */
  participantId?: string;
  /** Attribute values keyed by attribute UUID */
  values: Record<string, PublicParticipant["attributes"][number]["value"]>;
  files: FormFile[];
}

interface ParticipantFormProps {
  formDefinitions: FormDefinition[];
  onSubmit: (
    values: Record<string, PublicParticipant["attributes"][number]["value"]>,
    files: FormFile[],
    companions: CompanionFormSubmission[],
  ) => Promise<{
    success: boolean;
    isEmailTaken?: boolean;
    takenEmails?: string[];
    error?: SubmitFormError;
  }>;
  includeEmail?: boolean;
  /**
   * Registration only: lets the participant register companions in the same submission.
   * On later forms (edit mode) the participant's existing companions from `userData` are shown.
   */
  companions?: CompanionsConfig;
  includeGdpr?: boolean;
  includeTerms?: boolean;
  userData?: PublicParticipant;
  eventBlocks?: Block[];
  editMode?: boolean;
  eventSlug?: string;
  termsLink?: string | null;
}

export function ParticipantForm({
  formDefinitions,
  onSubmit,
  includeEmail = false,
  includeGdpr = false,
  includeTerms = false,
  userData,
  eventBlocks = [],
  editMode = false,
  companions,
  eventSlug = "",
  termsLink,
}: ParticipantFormProps) {
  const t = useTranslations("Form");
  const tEventDetails = useTranslations("EventDetails");

  const locale = useLocale();
  const router = useRouter();

  const [files, setFiles] = useState<File[]>([]);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [isAwaitingCaptcha, setIsAwaitingCaptcha] = useState<boolean>(false);
  const [didCaptchaFail, setDidCaptchaFail] = useState<boolean>(false);
  const [success, setSuccess] = useState<boolean>(false);
  const [companionIds, setCompanionIds] = useState<number[]>([]);
  const nextCompanionId = useRef(1);
  const sortedFormDefinitions = useMemo(
    () => formDefinitions.toSorted((a, b) => a.order - b.order),
    [formDefinitions],
  );

  const pendingFormData = useRef<z.infer<typeof formSchema> | null>(null);
  const captchaRef = useRef<TurnstileInstance>(null);

  const submitText = editMode ? t("save") : t("register");
  const submittingText = editMode ? t("saving") : t("registering");
  const successMessage = editMode ? t("saved") : t("registrationSuccess");

  const companionsEnabled = companions != null && !editMode;
  const existingCompanions = useMemo(
    () => (editMode ? (userData?.companions ?? []) : []),
    [editMode, userData],
  );
  const companionForms = useMemo<CompanionFormSection[]>(() => {
    const prefixedDefinitions = (key: string) =>
      sortedFormDefinitions.map((formDefinition) => ({
        ...formDefinition,
        attribute: {
          ...formDefinition.attribute,
          uuid: companionFieldName(key, formDefinition.attribute.uuid),
        },
      }));
    return [
      ...existingCompanions.map((companion) => ({
        key: companion.uuid,
        participantId: companion.uuid,
        email: companion.email,
        data: companion,
        formDefinitions: prefixedDefinitions(companion.uuid),
      })),
      ...companionIds.map((companionId) => ({
        key: String(companionId),
        emailField: companionFieldName(String(companionId), "email"),
        formDefinitions: prefixedDefinitions(String(companionId)),
      })),
    ];
  }, [companionIds, existingCompanions, sortedFormDefinitions]);

  const includeCompanionsConsent = companionsEnabled && companionIds.length > 0;
  const placesRequested = 1 + companionIds.length;
  const canAddCompanion =
    companionsEnabled &&
    companionIds.length < companions.maxCompanions &&
    (companions.placesLeft === null || placesRequested < companions.placesLeft);

  const formSchema = z.object({
    ...(includeEmail && { email: z.string().email(t("invalidEmail")) }),
    ...getSchemaObjectForPublicAttributes(formDefinitions),
    ...Object.fromEntries(
      companionForms.flatMap((companionForm) => [
        ...(companionForm.emailField === undefined
          ? []
          : [[companionForm.emailField, z.string().email(t("invalidEmail"))]]),
        ...Object.entries(
          getSchemaObjectForPublicAttributes(companionForm.formDefinitions),
        ),
      ]),
    ),
    ...(includeGdpr && {
      gdprConsent: z.literal<boolean>(true, {
        errorMap: () => ({
          message: t("gdprRequired"),
        }),
      }),
    }),
    ...(includeTerms && {
      termsAccepted: z.literal<boolean>(true, {
        errorMap: () => ({
          message: t("termsRequired"),
        }),
      }),
    }),
    ...(includeCompanionsConsent && {
      [COMPANIONS_CONSENT_FIELD]: z.literal<boolean>(true, {
        errorMap: () => ({
          message: t("companionsConsentRequired"),
        }),
      }),
    }),
  });

  // The schema changes when companions are added or removed, so the resolver reads the latest one
  const formSchemaRef = useRef(formSchema);
  formSchemaRef.current = formSchema;

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: async (values, context, options) =>
      zodResolver(formSchemaRef.current)(values, context, options),
    defaultValues: {
      ...(includeEmail && { email: userData?.email ?? "" }),
      ...(userData != null && storedAttributeValues(userData)),
      ...Object.fromEntries(
        existingCompanions.flatMap((companion) =>
          Object.entries(
            storedAttributeValues(
              companion,
              companionFieldName(companion.uuid, ""),
            ),
          ),
        ),
      ),
      ...(includeGdpr && { gdprConsent: false }),
      ...(includeTerms && { termsAccepted: false }),
    },
  });

  /** Stored data of the person a field belongs to: the participant or one of their companions */
  function getFieldOwnerData(fieldName: string) {
    if (!fieldName.startsWith(COMPANION_FIELD_PREFIX)) {
      return userData;
    }
    return companionForms.find((companionForm) =>
      fieldName.startsWith(companionFieldName(companionForm.key, "")),
    )?.data;
  }

  function getUserAttribute(fieldName: string) {
    const attributeUuid = toAttributeUuid(fieldName);
    return getFieldOwnerData(fieldName)?.attributes.find(
      (userAttribute) => userAttribute.attributeUuid === attributeUuid,
    );
  }

  // Block attributes (e.g. tables) can be picked once for the whole group: the participant's
  // choice is then copied to every companion, whose own block fields are hidden
  const blockFieldNames = useMemo(
    () =>
      sortedFormDefinitions
        .filter((definition) => definition.attribute.type === "block")
        .map((definition) => definition.attribute.uuid),
    [sortedFormDefinitions],
  );
  /** Blocks the group already has places in. They stay selectable when full, e.g. to swap places */
  const groupBlockUuids = useMemo(
    () =>
      (userData == null ? [] : [userData, ...existingCompanions]).flatMap(
        (participant) =>
          participant.attributes
            .filter((attribute) =>
              blockFieldNames.includes(attribute.attributeUuid),
            )
            .flatMap((attribute) => toBlockUuids(attribute.value)),
      ),
    [blockFieldNames, existingCompanions, userData],
  );
  const canPickBlocksForGroup =
    blockFieldNames.length > 0 && companionForms.length > 0;
  const [sameBlocksForGroup, setSameBlocksForGroup] = useState(() =>
    // On later forms, start with a shared choice only if the group already shares it
    existingCompanions.every((companion) =>
      blockFieldNames.every(
        (attributeUuid) =>
          JSON.stringify(
            toBlockUuids(
              companion.attributes.find(
                (attribute) => attribute.attributeUuid === attributeUuid,
              )?.value,
            ),
          ) ===
          JSON.stringify(
            toBlockUuids(
              userData?.attributes.find(
                (attribute) => attribute.attributeUuid === attributeUuid,
              )?.value,
            ),
          ),
      ),
    ),
  );
  const isPickingBlocksForGroup = canPickBlocksForGroup && sameBlocksForGroup;

  useEffect(() => {
    if (!isPickingBlocksForGroup) {
      return;
    }
    function copyBlocksToCompanions() {
      for (const fieldName of blockFieldNames) {
        const value: unknown = form.getValues(fieldName);
        for (const companionForm of companionForms) {
          form.setValue(
            companionFieldName(companionForm.key, fieldName),
            Array.isArray(value) ? toBlockUuids(value) : value,
            { shouldDirty: true },
          );
        }
      }
    }
    copyBlocksToCompanions();
    const subscription = form.watch((_values, { name }) => {
      if (name !== undefined && blockFieldNames.includes(name)) {
        copyBlocksToCompanions();
      }
    });
    return () => {
      subscription.unsubscribe();
    };
  }, [isPickingBlocksForGroup, blockFieldNames, companionForms, form]);

  function addCompanion() {
    const companionId = nextCompanionId.current;
    nextCompanionId.current += 1;
    // Without a value, the untranslated default "Required" error shows for an empty email
    form.setValue(companionFieldName(String(companionId), "email"), "");
    // A confirmation given earlier doesn't cover the new person
    form.setValue(COMPANIONS_CONSENT_FIELD, false);
    setCompanionIds((previous) => [...previous, companionId]);
  }

  function removeCompanion(companionId: number) {
    const prefix = companionFieldName(String(companionId), "");
    setCompanionIds((previous) => previous.filter((id) => id !== companionId));
    form.unregister(
      Object.keys(form.getValues()).filter((name) => name.startsWith(prefix)),
    );
    setFiles((previous) =>
      previous.filter((file) => !file.name.startsWith(prefix)),
    );
  }

  /**
   * Splits the flat form values and files into the participant's and the companions' ones,
   * with the companion prefixes stripped.
   */
  function splitSubmission(
    values: Record<string, PublicParticipant["attributes"][number]["value"]>,
  ) {
    const ownValues: Record<
      string,
      PublicParticipant["attributes"][number]["value"]
    > = {};
    for (const [name, value] of Object.entries(values)) {
      if (
        !name.startsWith(COMPANION_FIELD_PREFIX) &&
        name !== COMPANIONS_CONSENT_FIELD
      ) {
        ownValues[name] = value;
      }
    }
    const ownFiles = files
      .filter((file) => !file.name.startsWith(COMPANION_FIELD_PREFIX))
      .map((file) => ({ attributeUuid: file.name, file }));

    const companionSubmissions: CompanionFormSubmission[] = companionForms.map(
      (companionForm) => {
        const prefix = companionFieldName(companionForm.key, "");
        const companionValues: Record<
          string,
          PublicParticipant["attributes"][number]["value"]
        > = {};
        for (const formDefinition of companionForm.formDefinitions) {
          // In edit mode only the changed fields are submitted
          const fieldName = formDefinition.attribute.uuid;
          if (Object.hasOwn(values, fieldName)) {
            companionValues[toAttributeUuid(fieldName)] = values[fieldName];
          }
        }
        const email =
          companionForm.emailField === undefined
            ? undefined
            : values[companionForm.emailField];
        return {
          ...(companionForm.emailField !== undefined && {
            email: typeof email === "string" ? email : "",
          }),
          ...(companionForm.participantId !== undefined && {
            participantId: companionForm.participantId,
          }),
          values: normalizeOtherValues(companionValues, formDefinitions),
          files: files
            .filter((file) => file.name.startsWith(prefix))
            .map((file) => ({
              attributeUuid: toAttributeUuid(file.name),
              file,
            })),
        };
      },
    );

    return { ownValues, ownFiles, companionSubmissions };
  }

  /** Email fields of the people registered in this submission, the participant's first */
  function getEmailFields() {
    return [
      ...(includeEmail ? ["email"] : []),
      ...companionForms.flatMap((companionForm) =>
        companionForm.emailField === undefined
          ? []
          : [companionForm.emailField],
      ),
    ];
  }

  /** Marks the emails repeated in this submission. The backend rejects them as well */
  function checkDuplicateEmails(
    values: Record<string, PublicParticipant["attributes"][number]["value"]>,
  ) {
    const seenEmails = new Set<string>();
    let hasDuplicates = false;
    for (const fieldName of getEmailFields()) {
      const value = values[fieldName];
      if (typeof value !== "string" || value.trim() === "") {
        continue;
      }
      const email = value.trim().toLowerCase();
      if (seenEmails.has(email)) {
        form.setError(fieldName, {
          type: "manual",
          message: t("emailRepeated"),
        });
        if (!hasDuplicates) {
          scrollToField(fieldName);
        }
        hasDuplicates = true;
      }
      seenEmails.add(email);
    }
    return !hasDuplicates;
  }

  /** Marks the email fields of the people whose email is already registered */
  function markTakenEmails(
    values: Record<string, PublicParticipant["attributes"][number]["value"]>,
    takenEmails: string[],
  ) {
    const taken = new Set(takenEmails.map((email) => email.toLowerCase()));
    let isFirstTaken = true;
    for (const fieldName of getEmailFields()) {
      const value = values[fieldName];
      if (typeof value === "string" && taken.has(value.trim().toLowerCase())) {
        form.setError(fieldName, { type: "manual", message: t("emailTaken") });
        if (isFirstTaken) {
          isFirstTaken = false;
          scrollToField(fieldName);
        }
      }
    }
  }

  function resetStates() {
    router.refresh();
    form.reset();
    setCompanionIds([]);
    setFiles([]);
    setSuccess(false);
    setIsAwaitingCaptcha(false);
    setDidCaptchaFail(false);
    setCaptchaToken(null);
    pendingFormData.current = null;
  }

  const { toast } = useToast();

  // Temporarily disabled to avoid issues with dirty state not resetting after clearing values
  // useUnsavedForm(form.formState.isDirty);

  /**
   * Fourth, final stage of form submission. Calls onSubmit with the form data and captcha token.
   * If successful, resets form and sets success state.
   */
  async function submitWithCaptcha(
    values: z.infer<typeof formSchema>,
    token: string,
  ) {
    // When editing, send only the fields the participant changed. The backend keeps omitted
    // attributes as they are, while an empty value erases them (and deletes stored files)
    const submittedValues = editMode
      ? Object.fromEntries(
          Object.entries(values).filter(
            ([name]) => form.getFieldState(name).isDirty,
          ),
        )
      : values;

    const { ownValues, ownFiles, companionSubmissions } =
      splitSubmission(submittedValues);

    try {
      const result = await onSubmit(
        {
          ...normalizeOtherValues(ownValues, formDefinitions),
          "cf-turnstile-response": token,
        },
        ownFiles,
        companionSubmissions,
      );
      if (result.success) {
        setFiles([]);
        if (editMode) {
          form.reset(values);
        }
        setSuccess(true);
      } else {
        if (includeEmail && result.isEmailTaken === true) {
          if (result.takenEmails == null || result.takenEmails.length === 0) {
            form.setError("email", {
              type: "manual",
              message: t("emailTaken"),
            });
          } else {
            markTakenEmails(values, result.takenEmails);
          }
          toast({
            variant: "destructive",
            title: t("emailTakenTitle"),
            description: t("emailTaken"),
          });
        } else {
          form.setError("root", {
            type: "manual",
            message: editMode ? t("editSaveFailed") : t("registrationFailed"),
          });
          toast({
            variant: "destructive",
            title: editMode
              ? t("editSaveFailedTitle")
              : t("registrationFailedTitle"),
            description:
              result.error?.message ??
              translateOrFallback(
                tEventDetails,
                result.error?.key,
                result.error?.values,
              ) ??
              t("tryAgainLater"),
          });
        }
      }
    } catch (error) {
      console.error("Form submission failed", error);
      toast({
        variant: "destructive",
        title: editMode
          ? t("editSaveFailedTitle")
          : t("registrationFailedTitle"),
        description: t("serverError"),
      });
    } finally {
      // Tokens are single-use, so get a fresh one for the next submission
      captchaRef.current?.reset();
      setCaptchaToken(null);
      // We set it here instead of in `handleCaptchaVerify` to prevent submit button content flash
      setIsAwaitingCaptcha(false);
    }
  }

  if (success) {
    return (
      <div>
        <h2 className="text-center text-xl font-bold text-green-500 md:text-2xl">
          {successMessage}
        </h2>
        <br />
        <div className="text-center">
          <Button variant="eventDefault" type="button" onClick={resetStates}>
            {editMode ? t("editYourResponse") : t("fillAnotherForm")}
          </Button>
        </div>
      </div>
    );
  }

  /**
   * Third stage of form submission. Triggered upon captcha verification.
   * Calls submitWithCaptcha with the captcha token.
   */
  async function handleCaptchaVerify(token: string) {
    setCaptchaToken(token);
    setDidCaptchaFail(false);

    if (pendingFormData.current !== null) {
      await submitWithCaptcha(pendingFormData.current, token);
      pendingFormData.current = null;
    }
  }

  /**
   * When the participant picks blocks (e.g. tables) for their companions too, checks that each
   * block has a place for everyone it was picked for. The backend checks it again atomically.
   */
  function checkBlockPlacesForGroup(
    values: Record<string, PublicParticipant["attributes"][number]["value"]>,
  ) {
    if (companionForms.length === 0) {
      return true;
    }
    const blockFields = [
      ...sortedFormDefinitions,
      ...companionForms.flatMap(
        (companionForm) => companionForm.formDefinitions,
      ),
    ]
      .filter((definition) => definition.attribute.type === "block")
      .map((definition) => definition.attribute.uuid);

    const overfilledBlocks = findOverfilledBlocks(
      blockFields.map((fieldName) => ({
        fieldName,
        stored: toBlockUuids(getUserAttribute(fieldName)?.value),
        chosen: toBlockUuids(values[fieldName]),
      })),
      (blockUuid) => {
        const block = findBlock(eventBlocks, blockUuid);
        return block === undefined
          ? undefined
          : {
              capacity: block.capacity,
              count: block.blockParticipantCount ?? 0,
            };
      },
    );

    for (const { blockUuid, free, fieldNames } of overfilledBlocks) {
      // With a shared choice the companions' block fields are hidden, so the error goes to the
      // participant's field instead
      const errorFields = isPickingBlocksForGroup
        ? [
            ...new Set(
              fieldNames.map((fieldName) => toAttributeUuid(fieldName)),
            ),
          ]
        : fieldNames;
      for (const fieldName of errorFields) {
        form.setError(fieldName, {
          message: t("blockNotEnoughPlaces", {
            block: findBlock(eventBlocks, blockUuid)?.name ?? "",
            free,
            count: fieldNames.length,
          }),
        });
      }
    }
    return overfilledBlocks.length === 0;
  }

  /**
   * Second stage of form submission after Zod validation.
   * Checks captcha status: the challenge runs in the background as soon as the form renders,
   * so if it's already solved the form is submitted right away, otherwise we wait for it.
   *
   * After this function finishes, `form.formState.isSubmitSuccessful` will be true, that's why
   * we don't rely on it to show the success screen.
   */
  async function handleFormSubmit(values: z.infer<typeof formSchema>) {
    // Validate required file/drawing attributes
    const requiredFileDrawingFormDefinitions = [
      ...sortedFormDefinitions,
      ...companionForms.flatMap(
        (companionForm) => companionForm.formDefinitions,
      ),
    ].filter(
      (attribute) =>
        attribute.isRequired &&
        (attribute.attribute.type === "file" ||
          attribute.attribute.type === "drawing"),
    );

    let hasValidationErrors = false;

    for (const formDefinition of requiredFileDrawingFormDefinitions) {
      const hasFile = files.some(
        (file) => file.name === formDefinition.attribute.uuid,
      );
      const existingValue = getUserAttribute(
        formDefinition.attribute.uuid,
      )?.value;
      const hasExistingValue = existingValue != null && existingValue !== "";

      if (!hasFile && !hasExistingValue) {
        hasValidationErrors = true;
        form.setError(formDefinition.attribute.uuid, {
          message:
            formDefinition.attribute.type === "file"
              ? t("fileUploadRequired")
              : t("drawingRequired"),
        });
      }
    }

    if (!checkBlockPlacesForGroup(values)) {
      hasValidationErrors = true;
    }

    if (!checkDuplicateEmails(values)) {
      hasValidationErrors = true;
    }

    if (hasValidationErrors) {
      return;
    }

    if (captchaToken === null) {
      pendingFormData.current = values;

      setIsAwaitingCaptcha(true);
    } else {
      await submitWithCaptcha(values, captchaToken);
    }
  }

  function renderEmailField(name: string, placeholder: string) {
    return (
      <FormField
        control={form.control}
        name={name}
        render={({ field }) => (
          <FormItem>
            <FormLabel>
              {t("email")}{" "}
              <Tooltip>
                <TooltipTrigger type="button">
                  <span className="text-red-500">*</span>
                </TooltipTrigger>
                <TooltipContent className="max-w-(--radix-tooltip-content-available-width) text-wrap">
                  {t("emailIsRequiredTooltip")}
                </TooltipContent>
              </Tooltip>
            </FormLabel>
            <FormControl>
              <Input
                type="email"
                disabled={form.formState.isSubmitting}
                placeholder={placeholder}
                {...field}
                value={field.value as string}
              />
            </FormControl>
            <FormMessage className="text-sm text-red-500">
              {getFieldErrorMessage(form.formState.errors, name)}
            </FormMessage>
          </FormItem>
        )}
      />
    );
  }

  function renderAttributeFields(
    definitions: FormDefinition[],
    ownerData: PublicParticipant | undefined = userData,
  ) {
    return definitions.map((formDefinition) => {
      return (
        <FormField
          key={formDefinition.attribute.uuid}
          control={form.control}
          name={formDefinition.attribute.uuid}
          render={({ field }) => (
            <>
              <FormItem
                className={cn(
                  formDefinition.attribute.type === "checkbox" &&
                    "flex flex-row-reverse items-start justify-end space-y-0",
                )}
              >
                <FormLabel htmlFor={formDefinition.attribute.uuid}>
                  {legacyTranslate(formDefinition.attribute.name, locale)}{" "}
                  {formDefinition.isRequired ? (
                    <Tooltip>
                      <TooltipTrigger type="button">
                        <span className="text-red-500">*</span>
                      </TooltipTrigger>
                      <TooltipContent side="right">
                        {t("attributeIsRequiredTooltip")}
                      </TooltipContent>
                    </Tooltip>
                  ) : null}
                </FormLabel>
                <FormControl>
                  {formDefinition.attribute.type === "file" ? (
                    <AttributeInputFile
                      attribute={formDefinition.attribute}
                      field={field}
                      setError={form.control.setError}
                      resetField={form.resetField}
                      setFiles={setFiles}
                      lastUpdate={
                        getUserAttribute(formDefinition.attribute.uuid)
                          ?.updatedAt
                      }
                    />
                  ) : formDefinition.attribute.type === "drawing" ? (
                    <AttributeInputDrawing
                      attribute={formDefinition.attribute}
                      field={field}
                      setError={form.control.setError}
                      resetField={form.resetField}
                      setFiles={setFiles}
                      lastUpdate={
                        getUserAttribute(formDefinition.attribute.uuid)
                          ?.updatedAt
                      }
                    />
                  ) : (
                    <AttributeInput
                      attribute={formDefinition.attribute}
                      isRequired={formDefinition.isRequired}
                      userData={ownerData}
                      eventBlocks={eventBlocks.filter(
                        (block) =>
                          block.attributeUuid ===
                          toAttributeUuid(formDefinition.attribute.uuid),
                      )}
                      field={field}
                      shouldCheckUserData={editMode}
                      groupBlockUuids={groupBlockUuids}
                    />
                  )}
                </FormControl>
              </FormItem>
              <FormMessage className="text-sm text-red-500">
                {translateOrFallback(
                  t,
                  getFieldErrorMessage(
                    form.formState.errors,
                    formDefinition.attribute.uuid,
                  ),
                  {
                    name: legacyTranslate(formDefinition.attribute.name, "pl"),
                  },
                )}
              </FormMessage>
            </>
          )}
        />
      );
    });
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(handleFormSubmit)}
        className="w-full max-w-md space-y-4"
      >
        {includeEmail ? renderEmailField("email", t("emailPlaceholder")) : null}

        {canPickBlocksForGroup ? (
          <div className="flex flex-row items-start gap-3 rounded-lg border border-(--event-primary-color)/60 p-4">
            <Checkbox
              id="same-blocks-for-group"
              checked={sameBlocksForGroup}
              disabled={form.formState.isSubmitting}
              onCheckedChange={(checked) => {
                setSameBlocksForGroup(checked === true);
              }}
              className="mt-0.5"
            />
            <div className="space-y-1">
              <label
                htmlFor="same-blocks-for-group"
                className="text-sm leading-snug font-medium"
              >
                {t("sameBlocksForGroup", {
                  attributes: sortedFormDefinitions
                    .filter(
                      (definition) => definition.attribute.type === "block",
                    )
                    .map((definition) =>
                      legacyTranslate(definition.attribute.name, locale),
                    )
                    .join(", "),
                })}
              </label>
              <p className="text-foreground/70 text-sm">
                {t("sameBlocksForGroupDescription", {
                  count: companionForms.length,
                })}
              </p>
            </div>
          </div>
        ) : null}

        {renderAttributeFields(sortedFormDefinitions)}

        {companionForms.map((companionForm, index) => {
          const sectionDefinitions = isPickingBlocksForGroup
            ? companionForm.formDefinitions.filter(
                (definition) => definition.attribute.type !== "block",
              )
            : companionForm.formDefinitions;
          // A companion with nothing left to fill in is covered by the shared choice
          if (
            companionForm.emailField === undefined &&
            sectionDefinitions.length === 0
          ) {
            return null;
          }
          return (
            <section
              key={companionForm.key}
              aria-label={t("companionTitle", { number: index + 1 })}
              className="space-y-4 border-t-2 border-(--event-primary-color)/60 pt-6"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-lg font-semibold">
                    {t("companionTitle", { number: index + 1 })}
                  </h3>
                  {companionForm.email === undefined ? null : (
                    <p className="text-foreground/70 truncate text-sm">
                      {companionForm.email}
                    </p>
                  )}
                </div>
                {companionForm.emailField === undefined ? null : (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={form.formState.isSubmitting || isAwaitingCaptcha}
                    onClick={() => {
                      removeCompanion(Number(companionForm.key));
                    }}
                    aria-label={t("removeCompanion", { number: index + 1 })}
                  >
                    <X />
                  </Button>
                )}
              </div>
              {companionForm.emailField === undefined
                ? null
                : renderEmailField(
                    companionForm.emailField,
                    t("companionEmailPlaceholder"),
                  )}
              {renderAttributeFields(sectionDefinitions, companionForm.data)}
            </section>
          );
        })}

        {companionsEnabled ? (
          <div className="space-y-2">
            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={
                !canAddCompanion ||
                form.formState.isSubmitting ||
                isAwaitingCaptcha
              }
              onClick={addCompanion}
            >
              <UserPlus /> {t("addCompanion")}
            </Button>
            <p className="text-foreground/70 text-center text-sm">
              {companionIds.length > 0
                ? t("companionsPlacesInfo", { count: placesRequested })
                : null}{" "}
              {companionIds.length >= companions.maxCompanions
                ? t("companionsLimitReached", {
                    count: companions.maxCompanions,
                  })
                : companions.placesLeft !== null &&
                    placesRequested >= companions.placesLeft
                  ? t("companionsNoPlacesLeft")
                  : t("companionsMax", { count: companions.maxCompanions })}
            </p>
          </div>
        ) : null}

        {includeGdpr ? (
          <FormField
            control={form.control}
            name="gdprConsent"
            render={({ field }) => (
              <>
                <FormItem className="flex flex-row-reverse items-start justify-end space-y-0">
                  <FormLabel htmlFor="gdprConsent">
                    {t.rich("gdprNotice", {
                      infoLink: (chunks) => (
                        <Link
                          href={`/${eventSlug}/rodo`}
                          className="text-(--event-primary-color)/90"
                          target="_blank"
                        >
                          {chunks}
                        </Link>
                      ),
                    })}{" "}
                    <Tooltip>
                      <TooltipTrigger type="button">
                        <span className="grow text-red-500">*</span>
                      </TooltipTrigger>
                      <TooltipContent className="max-w-(--radix-tooltip-content-available-width) text-wrap">
                        {t("gdprIsRequiredTooltip")}
                      </TooltipContent>
                    </Tooltip>
                  </FormLabel>
                  <FormControl>
                    <Checkbox
                      id={"gdprConsent"}
                      checked={field.value === "true" || field.value === true}
                      onCheckedChange={(checked) => {
                        field.onChange(checked);
                      }}
                      className="mr-2"
                    />
                  </FormControl>
                </FormItem>
                <FormMessage className="text-sm text-red-500">
                  {getFieldErrorMessage(form.formState.errors, "gdprConsent")}
                </FormMessage>
              </>
            )}
          />
        ) : null}

        {includeTerms ? (
          <FormField
            control={form.control}
            name="termsAccepted"
            render={({ field }) => (
              <>
                <FormItem className="flex flex-row-reverse items-start justify-end space-y-0">
                  <FormLabel htmlFor="termsAccepted">
                    {t.rich("termsNotice", {
                      termsLink: (chunks) => (
                        <Link
                          href={termsLink ?? ""}
                          className="text-(--event-primary-color)/90"
                          target="_blank"
                        >
                          {chunks}
                        </Link>
                      ),
                    })}{" "}
                    <Tooltip>
                      <TooltipTrigger type="button">
                        <span className="grow text-red-500">*</span>
                      </TooltipTrigger>
                      <TooltipContent className="max-w-(--radix-tooltip-content-available-width) text-wrap">
                        {t("termsIsRequiredTooltip")}
                      </TooltipContent>
                    </Tooltip>
                  </FormLabel>
                  <FormControl>
                    <Checkbox
                      id={"termsAccepted"}
                      checked={field.value === "true" || field.value === true}
                      onCheckedChange={(checked) => {
                        field.onChange(checked);
                      }}
                      className="mr-2"
                    />
                  </FormControl>
                </FormItem>
                <FormMessage className="text-sm text-red-500">
                  {getFieldErrorMessage(form.formState.errors, "termsAccepted")}
                </FormMessage>
              </>
            )}
          />
        ) : null}

        {includeCompanionsConsent ? (
          <FormField
            control={form.control}
            name={COMPANIONS_CONSENT_FIELD}
            render={({ field }) => (
              <>
                <FormItem className="flex flex-row-reverse items-start justify-end space-y-0">
                  <FormLabel htmlFor={COMPANIONS_CONSENT_FIELD}>
                    {t.rich(
                      includeTerms
                        ? "companionsConsentNoticeWithTerms"
                        : "companionsConsentNotice",
                      {
                        infoLink: (chunks) => (
                          <Link
                            href={`/${eventSlug}/rodo`}
                            className="text-(--event-primary-color)/90"
                            target="_blank"
                          >
                            {chunks}
                          </Link>
                        ),
                        termsLink: (chunks) => (
                          <Link
                            href={termsLink ?? ""}
                            className="text-(--event-primary-color)/90"
                            target="_blank"
                          >
                            {chunks}
                          </Link>
                        ),
                      },
                    )}{" "}
                    <Tooltip>
                      <TooltipTrigger type="button">
                        <span className="grow text-red-500">*</span>
                      </TooltipTrigger>
                      <TooltipContent className="max-w-(--radix-tooltip-content-available-width) text-wrap">
                        {t("companionsConsentRequired")}
                      </TooltipContent>
                    </Tooltip>
                  </FormLabel>
                  <FormControl>
                    <Checkbox
                      id={COMPANIONS_CONSENT_FIELD}
                      checked={field.value === true}
                      onCheckedChange={(checked) => {
                        field.onChange(checked);
                      }}
                      className="mr-2"
                    />
                  </FormControl>
                </FormItem>
                <FormMessage className="text-sm text-red-500">
                  {getFieldErrorMessage(
                    form.formState.errors,
                    COMPANIONS_CONSENT_FIELD,
                  )}
                </FormMessage>
              </>
            )}
          />
        ) : null}

        {form.formState.errors.root?.message != null && (
          <FormMessage className="text-center text-sm whitespace-break-spaces text-red-500">
            {form.formState.errors.root.message}
          </FormMessage>
        )}

        <Turnstile
          ref={captchaRef}
          siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITEKEY ?? ""}
          options={{ appearance: "interaction-only", size: "flexible" }}
          onSuccess={handleCaptchaVerify}
          onExpire={() => {
            setCaptchaToken(null);
          }}
          onError={(captchaError) => {
            console.error("Captcha error occurred:", captchaError);
            setDidCaptchaFail(true);
          }}
        />

        {didCaptchaFail ? (
          <Button
            type="button"
            variant="destructive"
            className="sticky bottom-4 w-full shadow-lg md:bottom-0"
            onClick={(event) => {
              // React reuses this button's DOM node for the submit button, so without this
              // the click would also submit the form once the button re-renders
              event.preventDefault();
              setDidCaptchaFail(false);
              captchaRef.current?.reset();
            }}
          >
            <Ban className="size-8" />
            <span>{t("captchaFailed")}</span>
          </Button>
        ) : (
          <Button
            type="submit"
            variant="eventDefault"
            disabled={form.formState.isSubmitting || isAwaitingCaptcha}
            className="sticky bottom-4 w-full shadow-lg md:bottom-0"
            style={{ viewTransitionName: "register-button" }}
          >
            {form.formState.isSubmitting ? (
              <>
                <Loader2 className="animate-spin" /> {submittingText}
              </>
            ) : isAwaitingCaptcha ? (
              <>
                <Loader2 className="animate-spin" /> {t("captchaInProgress")}
              </>
            ) : (
              submitText
            )}
          </Button>
        )}
      </form>
    </Form>
  );
}

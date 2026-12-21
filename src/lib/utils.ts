import type { ClassValue } from "clsx";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { z } from "zod";

import { OTHER_VALUE_LABEL } from "@/components/attribute-input";
import type { Attribute, PublicFormAttribute } from "@/types/attributes";
import type { FormDefinition } from "@/types/forms";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const PHONE_REGEX = /\(?([0-9]{3})\)?([ .-]?)([0-9]{3})\2([0-9]{3})/;

export const SLUG_REGEX = /^[a-z0-9-]+$/;

export const COPY_SUFFIX_REGEX = / \((?:copy|kopia) \d+\)$/;

const POLISH_TO_ASCII: Record<string, string> = {
  ą: "a",
  ę: "e",
  ó: "o",
  ś: "s",
  ć: "c",
  ź: "z",
  ż: "z",
  ł: "l",
  ń: "n",
};

/** Converts a name to a slug compatible with SLUG_REGEX (a-z, 0-9, hyphens). */
export function nameToSlug(name: string): string {
  const withAscii = name.replaceAll(
    /[ąćęłńóśźż]/gi,
    (char) => POLISH_TO_ASCII[char.toLowerCase()] ?? char,
  );
  return withAscii
    .toLowerCase()
    .replaceAll(/\s+/g, "-")
    .replaceAll(/[^a-z0-9-]/g, "")
    .replaceAll(/-+/g, "-")
    .replaceAll(/^-|-$/g, "");
}

// Helper function for string validation
const requiredString = z
  .string({
    required_error: "fieldRequired",
  })
  .min(1, {
    message: "fieldRequired",
  });

const multiSelectRule = z
  .array(z.string(), {
    required_error: "fieldMinSelect",
  })
  .nonempty({
    message: "fieldMinSelect",
  });

const selectRule = requiredString.refine(
  (value) =>
    value.startsWith(OTHER_VALUE_LABEL)
      ? value.trim() !== OTHER_VALUE_LABEL
      : true,
  {
    message: "otherOptionValueRequired",
  },
);

function hasExistingOtherValue(value: string, options?: string[]) {
  if (!value.startsWith(OTHER_VALUE_LABEL)) {
    return false;
  }

  const otherValue = value.slice(OTHER_VALUE_LABEL.length).trim();
  return options?.some((option) => option.trim() === otherValue) ?? false;
}

function getMultiSelectRule(attribute: Pick<Attribute, "config">) {
  const rule =
    attribute.config.maxSelections == null
      ? multiSelectRule
      : multiSelectRule.max(attribute.config.maxSelections, {
          message: "fieldMaxSelect",
        });

  if (attribute.config.allowOther !== true) {
    return rule;
  }

  return rule
    .refine(
      (values) =>
        !values.some(
          (value) =>
            value.startsWith(OTHER_VALUE_LABEL) &&
            value.trim() === OTHER_VALUE_LABEL,
        ),
      { message: "otherOptionValueRequired" },
    )
    .refine(
      (values) =>
        !values.some((value) =>
          hasExistingOtherValue(value, attribute.config.options),
        ),
      { message: "otherOptionValueExists" },
    );
}

const validationRules: Record<PublicFormAttribute["type"], z.ZodType> = {
  select: selectRule,
  text: requiredString,
  time: requiredString,
  multiSelect: multiSelectRule,
  email: requiredString.email({
    message: "fieldEmail",
  }),
  color: z.string({
    required_error: "fieldColorRequired",
  }),
  textArea: requiredString,
  number: z.coerce.number({
    required_error: "fieldRequired",
    invalid_type_error: "fieldNumber",
  }),
  date: z.coerce.date({
    required_error: "fieldRequired",
    invalid_type_error: "fieldDate",
  }),
  datetime: z.coerce.date({
    required_error: "fieldRequired",
    invalid_type_error: "fieldDate",
  }),
  checkbox: z.literal<boolean>(true, {
    errorMap: () => ({
      message: "fieldRequiredChecked",
    }),
  }),
  tel: requiredString.regex(PHONE_REGEX, {
    message: "fieldPhone",
  }),
  // TODO: After upgrade to zod v4 we could use z.file() and simplify the validation and file handling
  // https://zod.dev/api?id=files
  file: z.any(),
  drawing: z.any(),
  block: z.any(),
};

export function getSchemaObjectForFormDefinition(
  formDefinition: FormDefinition,
) {
  const baseRule = getSchemaObjectForAttribute(formDefinition.attribute);
  return formDefinition.isRequired ? baseRule : baseRule.optional();
}

export function getSchemaObjectForAttribute(attribute: Attribute) {
  if (attribute.type === "multiSelect") {
    return getMultiSelectRule(attribute);
  }

  if (attribute.type === "select" && attribute.config.allowOther === true) {
    return selectRule.refine(
      (value) => !hasExistingOtherValue(value, attribute.config.options),
      {
        message: "otherOptionValueExists",
      },
    );
  }

  return validationRules[attribute.type];
}

export function getSchemaObjectForPublicAttributes(
  formDefinitions: FormDefinition[],
) {
  return Object.fromEntries(
    formDefinitions.map((formDefinition) => [
      formDefinition.attribute.uuid,
      getSchemaObjectForFormDefinition(formDefinition),
    ]),
  );
}

export async function getBase64FromUrl(url: string) {
  try {
    const response = await fetch(url);
    const blob = await response.blob();

    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        resolve(reader.result as string);
      };
      // eslint-disable-next-line unicorn/prefer-add-event-listener
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch (error) {
    console.error(
      `[getBase64FromUrl] Failed to get base64 from url ${url}:`,
      error,
    );
    return "";
  }
}

export function downloadFile(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/**
 * Parses a JSON string matching `{"pl": "text", "en": "text"}` format
 * @param value JSON string
 * @param language Locale key - either "pl" or "en"
 * @returns The text matching the locale. If not found - the `pl` text. If that wasn't found either - the first key's value. Otherwise - the original string
 */
export function legacyTranslate(value: string, language: string) {
  try {
    const parsed = JSON.parse(value) as Record<string, string>;
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    return parsed[language] ?? parsed.pl ?? Object.values(parsed)[0] ?? value;
  } catch {
    return value;
  }
}

export function getNextCopyName(
  name: string,
  existingNames: string[],
  english?: boolean,
) {
  const baseName = name.replace(COPY_SUFFIX_REGEX, "");
  // Copies made in either language share one counter
  const copyPrefixes = [`${baseName} (copy `, `${baseName} (kopia `];
  let highestNumber = 0;

  for (const existingName of existingNames) {
    const copyPrefix = copyPrefixes.find((prefix) =>
      existingName.startsWith(prefix),
    );
    if (copyPrefix !== undefined && existingName.endsWith(")")) {
      const copyNumber = existingName.slice(copyPrefix.length, -1);
      if (/^\d+$/.test(copyNumber) && Number(copyNumber) > highestNumber) {
        highestNumber = Number(copyNumber);
      }
    }
  }

  return `${baseName} (${english === true ? "copy" : "kopia"} ${(highestNumber + 1).toString()})`;
}

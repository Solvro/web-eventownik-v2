/* eslint-disable unicorn/prevent-abbreviations */
import { format } from "date-fns";
import { useLocale, useTranslations } from "next-intl";
import type { ControllerRenderProps, FieldValues } from "react-hook-form";

import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { legacyTranslate } from "@/lib/utils";
import type { PublicFormAttribute } from "@/types/attributes";
import type { Block } from "@/types/blocks";
import type { PublicParticipant } from "@/types/participant";

import { AttributeBlocksWrapper } from "./attribute-blocks-wrapper";

export function AttributeInput({
  attribute,
  userData,
  eventBlocks,
  field,
  isRequired = false,
  shouldCheckUserData = false,
  groupBlockUuids,
}: {
  attribute: PublicFormAttribute;
  userData?: PublicParticipant;
  eventBlocks?: Block[];
  field: ControllerRenderProps<FieldValues, string>;
  isRequired?: boolean;
  shouldCheckUserData?: boolean;
  /** Blocks that stay selectable when full, because the group already has places in them */
  groupBlockUuids?: string[];
}) {
  const locale = useLocale();
  const t = useTranslations("Form");
  //TODO add lacking implementation for block type
  switch (attribute.type) {
    case "text": {
      return <Input type="text" id={attribute.uuid} {...field} />;
    }
    case "number": {
      return (
        <Input
          type="number"
          onWheel={(event) => {
            event.currentTarget.blur();
          }}
          id={attribute.uuid}
          {...field}
        />
      );
    }
    case "select": {
      const clearValue = "__NONE__";

      return (
        <Select
          onValueChange={(val) => {
            field.onChange(val === clearValue ? undefined : val);
          }}
          defaultValue={field.value as string}
          {...field}
        >
          <SelectTrigger id={attribute.uuid}>
            <SelectValue
              placeholder={t("selectAttribute", {
                name: legacyTranslate(attribute.name, locale).toLowerCase(),
              })}
            />
          </SelectTrigger>
          <SelectContent>
            {attribute.config.options?.map((option) => (
              <SelectItem key={option} value={option}>
                {option}
              </SelectItem>
            ))}
            {!isRequired && (
              <SelectItem value={clearValue}>{t("none")}</SelectItem>
            )}
          </SelectContent>
        </Select>
      );
    }
    case "multiSelect": {
      return (
        <div className="border-input flex w-full flex-col rounded-xl border bg-transparent px-4 py-3 text-lg shadow-xs transition-colors">
          {attribute.config.options?.map((option) => (
            <div key={option} className="mb-2 flex items-center space-x-2">
              <Checkbox
                id={`${attribute.uuid}-${option}`}
                disabled={field.disabled}
                checked={((field.value ?? []) as string[]).includes(option)}
                onCheckedChange={(checked) => {
                  if (checked === true) {
                    field.onChange([
                      ...((field.value ?? []) as string[]),
                      option,
                    ]);
                  } else {
                    const newValues = ((field.value ?? []) as string[]).filter(
                      (value: string) => value !== option,
                    );

                    field.onChange(
                      newValues.length > 0 ? newValues : undefined,
                    );
                  }
                }}
              />
              <Label htmlFor={`${attribute.uuid}-${option}`}>{option}</Label>
            </div>
          ))}
        </div>
      );
    }
    case "email": {
      return <Input type="email" id={attribute.uuid} {...field} />;
    }
    case "date": {
      if (
        field.value !== undefined &&
        field.value !== null &&
        field.value !== ""
      ) {
        // It may break some features
        field.value = format(field.value as Date, "yyyy-MM-dd");
      }
      return <Input type="date" id={attribute.uuid} {...field} />;
    }
    case "datetime": {
      if (
        field.value !== undefined &&
        field.value !== null &&
        field.value !== ""
      ) {
        field.value = format(field.value as Date, "yyyy-MM-dd HH:mm");
      }
      return <Input type="datetime-local" id={attribute.uuid} {...field} />;
    }
    case "time": {
      return <Input type="time" id={attribute.uuid} {...field} />;
    }
    case "color": {
      return (
        <Input
          type="color"
          className="h-16 w-full"
          id={attribute.uuid}
          {...field}
        />
      );
    }
    case "textArea": {
      return <Textarea rows={3} id={attribute.uuid} {...field} />;
    }
    case "checkbox": {
      return (
        <div className="flex items-center space-x-2">
          <Checkbox
            id={attribute.uuid}
            checked={field.value === "true" || field.value === true}
            onCheckedChange={(checked) => {
              field.onChange(checked === true ? true : undefined);
            }}
          />
          {/*<Label htmlFor={field.name}>{attribute.label || field.name}</Label>*/}
        </div>
      );
    }
    case "tel": {
      return (
        <Input
          id={attribute.uuid}
          type="tel"
          pattern="^(\+\d{1,3})?\s?\d{3}\s?\d{3}\s?\d{3,4}$"
          maxLength={16}
          {...field}
        />
      );
    }
    case "file": {
      // Handled in ./attribute-input-file.tsx
      break;
    }
    case "drawing": {
      // Handled in ./attribute-input-drawing.tsx
      break;
    }
    case "block": {
      if (
        eventBlocks === undefined ||
        (shouldCheckUserData && userData === undefined)
      ) {
        return <div>{t("blockDataFetchFailed")} </div>;
      }
      return (
        <>
          {eventBlocks.map((rootBlock) => (
            <AttributeBlocksWrapper
              key={rootBlock.uuid}
              field={field}
              userData={userData}
              eventBlocks={rootBlock.children}
              maxSelections={attribute.config.maxSelections}
              groupBlockUuids={groupBlockUuids}
            />
          ))}
        </>
      );
    }
  }
}

import { RestrictToHorizontalAxis } from "@dnd-kit/abstract/modifiers";
import type { DragEndEvent } from "@dnd-kit/dom";
import { DragDropProvider } from "@dnd-kit/react";
import { isSortable } from "@dnd-kit/react/sortable";
import { PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useFormContext } from "react-hook-form";
import type { z } from "zod";

import {
  CLEAR_VALUE_LABEL,
  OTHER_VALUE_LABEL,
} from "@/components/attribute-input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MultiSelect } from "@/components/ui/multi-select";
import {
  Select,
  SelectContent,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { translateOrFallback } from "@/i18n/utils";
import type { Attribute, AttributeType } from "@/types/attributes";

import { AttributeTypeOptions } from "./attribute-type-options";
import type { EventAttributesFormSchema } from "./schema";
import { SortableOption } from "./sortable-option";

// Required for usage of useFieldArray hook
/* eslint-disable @typescript-eslint/restrict-template-expressions */

export interface AttributeItemProps {
  attribute: Attribute;
  index: number;
  onUpdateItem?: (index: number, value: Attribute) => void;
}

const getOptionValue = (option: unknown): string => {
  if (typeof option === "string") {
    return option;
  }

  if (
    typeof option === "object" &&
    option !== null &&
    "value" in option &&
    typeof (option as { value: unknown }).value === "string"
  ) {
    return (option as { value: string }).value;
  }

  return "";
};

export function AttributeItem({
  attribute,
  index,
  onUpdateItem,
}: AttributeItemProps) {
  const t = useTranslations("EventDetails");
  const { register, formState, setValue, getValues, watch } =
    useFormContext<z.infer<typeof EventAttributesFormSchema>>();
  const [optionsInput, setOptionsInput] = useState("");
  const { toast } = useToast();

  const allAttributes = watch("attributes");

  const handleDragEnd: DragEndEvent = (event) => {
    if (event.canceled) {
      return;
    }

    const { source } = event.operation;

    if (source != null && isSortable(source)) {
      const initialIndex = source.sortable.initialIndex;
      const newIndex = source.index;

      if (initialIndex !== newIndex) {
        const oldOptions = getValues(`attributes.${index}.config.options`);
        if (oldOptions != null) {
          const newOptions = [...oldOptions];
          const [removed] = newOptions.splice(initialIndex, 1);
          newOptions.splice(newIndex, 0, removed);
          setValue(`attributes.${index}.config.options`, newOptions);
          onUpdateItem?.(index, getValues(`attributes.${index}`));
        }
      }
    }
  };

  const addOption = () => {
    const trimmedValue = optionsInput.trim();
    const oldOptions = getValues(`attributes.${index}.config.options`);
    if (trimmedValue) {
      if (
        trimmedValue === CLEAR_VALUE_LABEL ||
        trimmedValue.startsWith(OTHER_VALUE_LABEL)
      ) {
        toast({
          title: t("reservedOptionName"),
          variant: "destructive",
        });
        return;
      }

      const exists = oldOptions?.includes(trimmedValue) ?? false;
      if (exists) {
        toast({
          title: t("duplicate"),
          description: t("optionAlreadyExists"),
          variant: "destructive",
        });
      } else {
        const newOptions = [...(oldOptions ?? []), trimmedValue];
        setValue(`attributes.${index}.config.options`, newOptions);
        setOptionsInput("");
        onUpdateItem?.(index, getValues(`attributes.${index}`));
      }
    }
  };

  const handleRemoveOption = (optionToRemove: string) => {
    setValue(
      `attributes.${index}.config.options`,
      getValues(`attributes.${index}.config.options`)?.filter(
        (o) => o !== optionToRemove,
      ) ?? [],
    );
    onUpdateItem?.(index, getValues(`attributes.${index}`));
  };

  return (
    <div className="flex flex-1 flex-col gap-2">
      <div className="flex w-full flex-col gap-2 lg:flex-row">
        <div className="flex flex-1 flex-col gap-2">
          <Input
            defaultValue={attribute.name}
            {...register(`attributes.${index}.name`)}
            disabled={formState.isSubmitting}
            placeholder={t("attributeLabel")}
            className="flex-1"
            onBlur={() => {
              onUpdateItem?.(index, getValues(`attributes.${index}`));
            }}
          />
          <FormMessage className="text-sm text-red-500">
            {translateOrFallback(
              t,
              formState.errors.attributes?.[index]?.name?.message,
            )}
          </FormMessage>
        </div>

        <Select
          defaultValue={attribute.type}
          onValueChange={(value: AttributeType) => {
            setValue(`attributes.${index}.type`, value);
            onUpdateItem?.(index, getValues(`attributes.${index}`));
          }}
        >
          <SelectTrigger className="w-full lg:w-55">
            <SelectValue placeholder="Type" />
          </SelectTrigger>
          <SelectContent className="max-h-62">
            <AttributeTypeOptions />
          </SelectContent>
        </Select>
      </div>

      <div className="mt-2 ml-2 flex items-center gap-2">
        <Checkbox
          id={`showInTable-${index.toString()}`}
          onCheckedChange={(checked) => {
            setValue(`attributes.${index}.showInList`, checked === true);
            onUpdateItem?.(index, getValues(`attributes.${index}`));
          }}
          defaultChecked={attribute.showInList}
        />
        <Label htmlFor={`showInTable-${index.toString()}`}>
          {t("showInTable")}
        </Label>
      </div>

      {(watch(`attributes.${index}.type`) === "select" ||
        watch(`attributes.${index}.type`) === "multiSelect") && (
        <div className="mt-2 flex flex-col gap-2 rounded-md border p-4">
          <div className="mb-2 ml-2 flex items-center space-x-2">
            <Checkbox
              id={`allowOther-${index.toString()}`}
              onCheckedChange={(checked) => {
                setValue(
                  `attributes.${index}.config.allowOther`,
                  checked === true ? true : undefined,
                );
                onUpdateItem?.(index, getValues(`attributes.${index}`));
              }}
              defaultChecked={attribute.config.allowOther}
            />
            <Label htmlFor={`allowOther-${index.toString()}`}>
              {t("allowOther")}
            </Label>
          </div>

          <div className="flex gap-2">
            <Input
              value={optionsInput}
              onChange={(event_) => {
                setOptionsInput(event_.target.value);
              }}
              placeholder={t("newOption")}
              onKeyDown={(event_) => {
                event_.key === "Enter" && addOption();
              }}
            />
            <Button
              variant="outline"
              className="gap-2"
              onClick={addOption}
              disabled={optionsInput.trim() === "" || formState.isSubmitting}
            >
              <PlusIcon className="h-4 w-4" />
              <span className="hidden lg:inline">{t("addOption")}</span>
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <DragDropProvider
              onDragEnd={handleDragEnd}
              modifiers={[RestrictToHorizontalAxis]}
            >
              {watch(`attributes.${index}.config.options`)?.map(
                (option, optionIndex) => {
                  const optionValue = getOptionValue(option);
                  return (
                    <SortableOption
                      key={optionValue}
                      option={optionValue}
                      index={optionIndex}
                      onRemove={handleRemoveOption}
                    />
                  );
                },
              )}
            </DragDropProvider>
          </div>
          {watch(`attributes.${index}.type`) === "multiSelect" && (
            <div className="space-y-2">
              <Label htmlFor={`maxSelections-${index.toString()}`}>
                {t("maxSelectedOptions")}
              </Label>
              <Input
                id={`maxSelections-${index.toString()}`}
                defaultValue={attribute.config.maxSelections ?? ""}
                onChange={(event_) => {
                  const value = event_.target.value;
                  const maxSelections = Number.parseInt(value, 10);
                  setValue(
                    `attributes.${index}.config.maxSelections`,
                    value === "" || Number.isNaN(maxSelections)
                      ? undefined
                      : Math.max(maxSelections, 1),
                  );
                }}
                placeholder={t("example3")}
                onBlur={() => {
                  onUpdateItem?.(index, getValues(`attributes.${index}`));
                }}
                type="number"
                min={1}
              />
              <p className="text-muted-foreground text-sm">
                {t("leaveEmptyForUnlimitedSelections")}
              </p>
            </div>
          )}
        </div>
      )}

      {watch(`attributes.${index}.type`) === "block" && (
        <div className="mt-2 flex flex-col gap-2 rounded-md border p-4">
          <div className="space-y-2">
            <Label htmlFor={`block-attributes-${index.toString()}`}>
              {t("visibleAttributesForParticipants")}
            </Label>
            <MultiSelect
              id={`block-attributes-${index.toString()}`}
              options={[
                { label: "Email", value: "email" },
                ...(Array.isArray(allAttributes) ? allAttributes : [])
                  .map((a, index_) => ({ ...a, _index: index_ }))
                  .filter((a) => a._index !== index)
                  .map((a) => ({ label: a.name, value: a.uuid })),
              ]}
              onValueChange={(values) => {
                setValue(
                  `attributes.${index}.config.participantFields`,
                  values,
                );
                onUpdateItem?.(index, getValues(`attributes.${index}`));
              }}
              defaultValue={(
                getValues(`attributes.${index}.config.participantFields`) ?? []
              ).map((field) => getOptionValue(field))}
              placeholder={t("selectAttributes")}
            />
            <p className="text-muted-foreground text-sm">
              {t("anonymousRegistrationsInfo")}
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor={`maxSelections-${index.toString()}`}>
              {t("maxSelectedBlocks")}
            </Label>
            <Input
              id={`maxSelections-${index.toString()}`}
              defaultValue={attribute.config.maxSelections ?? 1}
              onChange={(event_) => {
                setValue(
                  `attributes.${index}.config.maxSelections`,
                  Math.max(Number.parseInt(event_.target.value, 10) || 1, 1),
                );
              }}
              placeholder={t("example3")}
              onBlur={() => {
                onUpdateItem?.(index, getValues(`attributes.${index}`));
              }}
              type="number"
              min={1}
              className="[appearance:textfield]"
            />
            <FormMessage className="text-sm text-red-500">
              {translateOrFallback(
                t,

                formState.errors.attributes?.[index]?.config?.maxSelections
                  ?.message,
              )}
            </FormMessage>
          </div>
        </div>
      )}
    </div>
  );
}

AttributeItem.displayName = "AttributeItem";

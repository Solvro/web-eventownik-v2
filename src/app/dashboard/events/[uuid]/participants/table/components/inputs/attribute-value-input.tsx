"use client";

import { format } from "date-fns";
import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import {
  CLEAR_VALUE_LABEL,
  OTHER_VALUE_LABEL,
} from "@/components/attribute-input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { MultiSelect } from "@/components/ui/multi-select";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import type { Attribute, AttributeOption } from "@/types/attributes";
import type { Block } from "@/types/blocks";

interface AttributeValueInputProps {
  attribute: Attribute;
  blocks: (Block | null)[];
  value: string | string[] | undefined;
  onChange: (value: string | string[] | undefined) => void;
  idPrefix?: string;
}

export function AttributeValueInput({
  attribute,
  blocks,
  value,
  onChange,
}: AttributeValueInputProps) {
  type MultiOption = AttributeOption | Block;
  const t = useTranslations("Table");
  const { toast } = useToast();
  const [newMultiSelectValue, setNewMultiSelectValue] = useState("");
  const stringValue = typeof value === "string" ? value : "";

  function resolveMultiOption(option: MultiOption): {
    value: string;
    label: string;
  } {
    if (typeof option === "string") {
      return { value: option, label: option };
    }

    if ("uuid" in option) {
      return { value: option.uuid, label: option.name };
    }

    return { value: option.value, label: option.label };
  }

  function renderMultiOptions(options: MultiOption[] | undefined | null) {
    const selected = Array.isArray(value) ? value : [];
    const resolvedOptions = (options ?? []).map((option) => {
      const resolved = resolveMultiOption(option);
      return { label: resolved.label, value: resolved.value };
    });
    const knownValues = new Set(resolvedOptions.map((option) => option.value));
    const userOptions = selected
      .filter((selectedValue) => !knownValues.has(selectedValue))
      .map((selectedValue) => ({
        label: `${t("other")}: ${selectedValue}`,
        value: selectedValue,
      }));
    const hasCustomValue = selected.some(
      (selectedValue) => !knownValues.has(selectedValue),
    );

    function addCustomValue() {
      const newValue = newMultiSelectValue.trim();
      if (newValue !== "") {
        if (
          newValue === CLEAR_VALUE_LABEL ||
          newValue.startsWith(OTHER_VALUE_LABEL)
        ) {
          toast({
            title: t("reservedOptionName"),
            variant: "destructive",
          });
          return;
        }

        const alreadyExists =
          knownValues.has(newValue) ||
          selected.some((selectedValue) => selectedValue.trim() === newValue);

        if (alreadyExists) {
          toast({
            title: t("customOptionExists"),
            variant: "destructive",
          });
        } else {
          onChange([...selected, newValue]);
          setNewMultiSelectValue("");
        }
      }
    }

    return (
      <div className="flex flex-col gap-2">
        <MultiSelect
          maxCount={2}
          options={[...resolvedOptions, ...userOptions]}
          defaultValue={selected}
          onValueChange={(next) => {
            onChange(next);
          }}
        />
        {attribute.config.allowOther === true && !hasCustomValue && (
          <div className="flex gap-2">
            <Input
              aria-label={t("enterOwnValue")}
              placeholder={t("enterOwnValue")}
              value={newMultiSelectValue}
              onChange={(event_) => {
                setNewMultiSelectValue(event_.target.value);
              }}
              onKeyDown={(event_) => {
                if (event_.key === "Enter") {
                  event_.preventDefault();
                  addCustomValue();
                }
              }}
            />
            <Button
              type="button"
              variant="outline"
              aria-label={t("enterOwnValue")}
              disabled={newMultiSelectValue.trim() === ""}
              onClick={addCustomValue}
            >
              <Plus aria-hidden="true" />
            </Button>
          </div>
        )}
      </div>
    );
  }

  switch (attribute.type) {
    case "text": {
      return (
        <Input
          type="text"
          value={stringValue}
          onChange={(event_) => {
            onChange(event_.target.value);
          }}
        />
      );
    }

    case "number": {
      return (
        <Input
          type="number"
          value={stringValue}
          onChange={(event_) => {
            onChange(event_.target.value);
          }}
          onWheel={(event_) => {
            event_.currentTarget.blur();
          }}
        />
      );
    }

    case "email": {
      return (
        <Input
          type="email"
          value={stringValue}
          onChange={(event_) => {
            onChange(event_.target.value);
          }}
        />
      );
    }

    case "tel": {
      return (
        <Input
          type="tel"
          value={stringValue}
          onChange={(event_) => {
            onChange(event_.target.value);
          }}
          maxLength={16}
        />
      );
    }

    case "date": {
      const dateValue =
        stringValue === "" ? "" : format(new Date(stringValue), "yyyy-MM-dd");
      return (
        <Input
          type="date"
          value={dateValue}
          onChange={(event_) => {
            onChange(event_.target.value);
          }}
        />
      );
    }

    case "datetime": {
      const datetimeValue =
        stringValue === ""
          ? ""
          : format(new Date(stringValue), "yyyy-MM-dd'T'HH:mm");
      return (
        <Input
          type="datetime-local"
          value={datetimeValue}
          onChange={(event_) => {
            onChange(event_.target.value);
          }}
        />
      );
    }

    case "time": {
      return (
        <Input
          type="time"
          value={stringValue}
          onChange={(event_) => {
            onChange(event_.target.value);
          }}
        />
      );
    }

    case "color": {
      return (
        <Input
          type="color"
          value={stringValue === "" ? "#000000" : stringValue}
          onChange={(event_) => {
            onChange(event_.target.value);
          }}
        />
      );
    }

    case "textArea": {
      return (
        <Textarea
          value={stringValue}
          onChange={(event_) => {
            onChange(event_.target.value);
          }}
          rows={2}
        />
      );
    }

    case "checkbox": {
      return (
        <Checkbox
          checked={stringValue === "true"}
          onCheckedChange={(checked) => {
            onChange(String(checked));
          }}
        />
      );
    }

    case "select": {
      return (
        <div className="flex flex-col gap-2">
          <Select
            value={
              stringValue.startsWith(OTHER_VALUE_LABEL)
                ? OTHER_VALUE_LABEL
                : stringValue
            }
            onValueChange={(value_) => {
              onChange(value_ === CLEAR_VALUE_LABEL ? undefined : value_);
            }}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={CLEAR_VALUE_LABEL}>{t("none")}</SelectItem>
              {attribute.config.allowOther === true && (
                <SelectItem value={OTHER_VALUE_LABEL}>{t("other")}</SelectItem>
              )}

              {attribute.config.options?.map((option) => (
                <SelectItem key={option} value={option}>
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {attribute.config.allowOther === true &&
          typeof value === "string" &&
          value.startsWith(OTHER_VALUE_LABEL) ? (
            <Input
              type="text"
              placeholder={t("enterOwnValue")}
              value={value.slice(OTHER_VALUE_LABEL.length)}
              onChange={(event_) => {
                onChange(`${OTHER_VALUE_LABEL}${event_.target.value}`);
              }}
            />
          ) : null}
        </div>
      );
    }

    case "multiSelect": {
      return renderMultiOptions(attribute.config.options);
    }

    case "block": {
      const rootBlock =
        blocks.find((b) => b?.attributeUuid === attribute.uuid) ?? null;
      const isMultiple = (attribute.config.maxSelections ?? 1) > 1;

      if (isMultiple) {
        const selected = Array.isArray(value)
          ? value
          : value == null || value === ""
            ? []
            : [value];
        const options = (rootBlock?.children ?? []).map((block) => ({
          label: block.name,
          value: block.uuid,
        }));

        return (
          <MultiSelect
            maxCount={2}
            options={options}
            defaultValue={selected}
            onValueChange={(next) => {
              const maxSelections = attribute.config.maxSelections ?? 1;
              onChange(next.slice(0, maxSelections));
            }}
          />
        );
      }

      const selectedBlock = rootBlock?.children.find(
        (block) => block.uuid === stringValue,
      );

      return (
        <Select
          value={stringValue}
          onValueChange={(value_) => {
            onChange(value_ === CLEAR_VALUE_LABEL ? undefined : value_);
          }}
        >
          <SelectTrigger>
            <SelectValue>{selectedBlock?.name ?? t("none")}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={CLEAR_VALUE_LABEL}>{t("none")}</SelectItem>
            {rootBlock?.children.map((block) => (
              <SelectItem key={block.uuid} value={block.uuid}>
                {block.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      );
    }

    case "file":
    case "drawing": {
      return null;
    }
  }
}

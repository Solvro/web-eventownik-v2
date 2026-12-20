"use client";

/* eslint-disable unicorn/prevent-abbreviations */
import type { CellContext } from "@tanstack/react-table";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { OTHER_VALUE_LABEL } from "@/components/attribute-input";
import { Input } from "@/components/ui/input";
import type { Attribute } from "@/types/attributes";
import type { Block } from "@/types/blocks";
import type {
  FlattenedParticipant,
  ParticipantAttributeValueType,
} from "@/types/participant";

import { formatAttributeValue } from "../../core/utils";
import { DownloadAttributeFileButton } from "../buttons/download-file-attribute-button";
import { DrawingPreviewButton } from "../buttons/drawing-preview-button";
import { AttributeValueInput } from "../inputs/attribute-value-input";

const IMMEDIATE_TYPES = new Set(["checkbox", "select", "multiSelect", "block"]);

interface EditableCellProps {
  info: CellContext<FlattenedParticipant, ParticipantAttributeValueType>;
  attribute?: Attribute;
  blocks?: (Block | null)[];
}

export function EditableCell({
  info,
  attribute,
  blocks = [],
}: EditableCellProps) {
  const isEditing = info.row.original.mode === "edit";
  const value = info.getValue();

  if (!isEditing) {
    if (attribute != null) {
      const hasValue = value !== undefined && value !== null && value !== "";

      if (hasValue && attribute.type === "file") {
        return (
          <DownloadAttributeFileButton
            attribute={attribute}
            eventUuid={info.table.options.meta?.eventUuid ?? ""}
            participant={info.row.original}
          />
        );
      }

      if (hasValue && attribute.type === "drawing") {
        return (
          <DrawingPreviewButton
            attribute={attribute}
            eventUuid={info.table.options.meta?.eventUuid ?? ""}
            participant={info.row.original}
          />
        );
      }

      const formatted = formatAttributeValue(
        value,
        attribute.type,
        attribute.uuid,
        blocks,
      );
      return formatted instanceof Date ? formatted.toISOString() : formatted;
    }
    return value == null ? "" : String(value);
  }

  return (
    <EditableCellInput info={info} attribute={attribute} blocks={blocks} />
  );
}

function EditableCellInput({
  info,
  attribute,
  blocks = [],
}: EditableCellProps) {
  const t = useTranslations("Table");

  const rawValue = info.getValue();
  const stringValue =
    rawValue == null || Array.isArray(rawValue) ? "" : String(rawValue);
  const key = attribute == null ? info.column.id : attribute.uuid;

  const [localValue, setLocalValue] = useState<string | string[] | undefined>(
    () => {
      if (attribute?.type === "multiSelect") {
        return Array.isArray(rawValue)
          ? rawValue
          : rawValue == null || rawValue === ""
            ? []
            : [String(rawValue)];
      }

      if (attribute?.type === "block") {
        const isMultiple = (attribute.config.maxSelections ?? 1) > 1;
        if (isMultiple) {
          return Array.isArray(rawValue)
            ? rawValue
            : rawValue == null || rawValue === ""
              ? []
              : [String(rawValue)];
        }
        if (Array.isArray(rawValue)) {
          return rawValue[0] ?? "";
        }
        return rawValue == null ? "" : String(rawValue);
      }

      if (
        attribute?.type !== "select" ||
        attribute.config.allowOther !== true ||
        stringValue === ""
      ) {
        return stringValue;
      }

      const matchesOption =
        attribute.config.options?.some(
          (option) => option.trim() === stringValue.trim(),
        ) ?? false;

      return matchesOption ? stringValue : `${OTHER_VALUE_LABEL}${stringValue}`;
    },
  );

  function updateRow(newValue: string | string[] | undefined) {
    info.table.options.meta?.updateData(info.row.index, {
      ...info.row.original,
      [key]: newValue,
    });
  }

  if (
    attribute != null &&
    (attribute.type === "file" || attribute.type === "drawing")
  ) {
    return (
      <span className="text-muted-foreground text-sm italic">
        {stringValue === "" ? "—" : t("uploaded")}
      </span>
    );
  }

  const isImmediate =
    attribute == null ? false : IMMEDIATE_TYPES.has(attribute.type);

  function handleChange(newValue: string | string[] | undefined) {
    setLocalValue(newValue);
    if (isImmediate) {
      updateRow(newValue);
    }
  }

  return (
    <div
      onBlur={() => {
        if (!isImmediate) {
          updateRow(localValue);
        }
      }}
    >
      {attribute == null ? (
        <Input
          value={typeof localValue === "string" ? localValue : ""}
          onChange={(e) => {
            handleChange(e.target.value);
          }}
        />
      ) : (
        <AttributeValueInput
          attribute={attribute}
          blocks={blocks}
          value={localValue}
          onChange={handleChange}
          idPrefix={key}
        />
      )}
    </div>
  );
}

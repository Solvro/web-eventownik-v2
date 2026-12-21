/* eslint-disable @typescript-eslint/switch-exhaustiveness-check */
/* eslint-disable unicorn/switch-case-braces */
import type { SortDirection } from "@tanstack/react-table";
import { format } from "date-fns";

import { OTHER_VALUE_LABEL } from "@/components/attribute-input";
import type { Attribute } from "@/types/attributes";
import type { Block } from "@/types/blocks";
import type { ParticipantAttributeValueType } from "@/types/participant";

export function getAriaSort(
  sortDirection: SortDirection | false,
): "none" | "ascending" | "descending" | "other" | undefined {
  if (sortDirection === false) {
    return "none";
  }
  if (sortDirection === "asc") {
    return "ascending";
  }
  return "descending";
}

export function formatAttributeValue(
  value: ParticipantAttributeValueType,
  type: Attribute["type"],
  attributeUuid: string,
  blocks: (Block | null)[],
): ParticipantAttributeValueType {
  if (value === undefined || value === null || value === "") {
    return value;
  }

  switch (type) {
    case "date":
      return format(new Date(value as string | number | Date), "dd-MM-yyyy");
    case "datetime":
      return format(
        new Date(value as string | number | Date),
        "dd-MM-yyyy HH:mm:ss",
      );
    case "block": {
      const rootBlock = blocks.find((b) => b?.attributeUuid === attributeUuid);

      if (rootBlock === undefined) {
        return value;
      }

      const ids = Array.isArray(value) ? value : [String(value)];
      return ids
        .map(
          (id) => rootBlock?.children.find((block) => block.uuid === id)?.name,
        )
        .filter(Boolean)
        .join(", ");
    }
    case "multiSelect": {
      const items = Array.isArray(value) ? value : [String(value)];
      return items.filter(Boolean).join(", ");
    }
    // The backend returns booleans, which React doesn't render
    case "checkbox":
      return String(value);
    default:
      return value;
  }
}

/**
 * Converts a value from the table representation to the one the backend expects.
 */
export function toBackendAttributeValue(
  type: Attribute["type"],
  value: string | string[] | undefined,
): string | string[] | null {
  if (value == null) {
    return null;
  }

  if (Array.isArray(value)) {
    return value.length > 0 ? value : null;
  }

  if (value.trim() === "") {
    return null;
  }

  if (type === "block" || type === "multiSelect") {
    return [value];
  }

  if (type === "select" && value.startsWith(OTHER_VALUE_LABEL)) {
    return value.slice(OTHER_VALUE_LABEL.length);
  }

  return value;
}

import type { Column } from "@tanstack/react-table";
import { Filter } from "lucide-react";
import { useTranslations } from "next-intl";

import { OTHER_VALUE_LABEL } from "@/components/attribute-input";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { AttributeType } from "@/types/attributes";
import type { Block } from "@/types/blocks";
import type {
  FlattenedParticipant,
  ParticipantAttributeValueType,
} from "@/types/participant";

export function FilterButton({
  attributeType,
  allowOther,
  options_,
  column,
  blocks,
  attributeUuid,
}: {
  attributeType: AttributeType;
  allowOther?: boolean;
  options_?: (string | { label: string; value: string })[];
  column: Column<FlattenedParticipant, ParticipantAttributeValueType>;
  blocks: (Block | null)[] | null;
  attributeUuid: string;
}) {
  const t = useTranslations("Table");

  if (
    attributeType === "checkbox" ||
    attributeType === "select" ||
    (attributeType === "multiSelect" && options_ !== undefined) ||
    attributeType === "block"
  ) {
    let options: {
      label: string;
      value: ParticipantAttributeValueType;
    }[] =
      options_ === undefined
        ? []
        : options_.map((option) =>
            typeof option === "string"
              ? { label: option, value: option }
              : { label: option.label, value: option.value },
          );

    if (attributeType === "checkbox" && options_ === undefined) {
      options = [
        { label: t("true"), value: "true" },
        { label: t("false"), value: "false" },
      ];
    }

    if (attributeType === "block") {
      const rootBlock = blocks?.find((b) => b?.attributeUuid === attributeUuid);
      options =
        rootBlock?.children.map((block) => ({
          label: block.name,
          value: block.uuid,
        })) ?? [];
    }

    if (
      (attributeType === "select" || attributeType === "multiSelect") &&
      allowOther === true
    ) {
      options.push({ label: t("other"), value: OTHER_VALUE_LABEL });
    }

    const filterValues =
      (column.getFilterValue() as
        | ParticipantAttributeValueType[]
        | undefined) ?? [];

    options.push({ label: t("none"), value: null });

    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant={filterValues.length === 0 ? "eventGhost" : "outline"}
            size="icon"
            aria-label={t("openFiltersMenu")}
          >
            <Filter strokeWidth={filterValues.length === 0 ? 2 : 3} />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          {options.map(({ label, value }) => {
            return (
              <DropdownMenuCheckboxItem
                key={value === null ? "__null__" : label}
                onSelect={(event) => {
                  event.preventDefault();
                }}
                checked={filterValues.includes(value)}
                onCheckedChange={(checked) => {
                  const newFilterValues = checked
                    ? [...filterValues, value]
                    : filterValues.filter((_value) => _value !== value);
                  column.setFilterValue(
                    newFilterValues.length > 0 ? newFilterValues : [],
                  );
                }}
              >
                {label}
              </DropdownMenuCheckboxItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }
  return null;
}

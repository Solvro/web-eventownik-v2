import type { Row } from "@tanstack/react-table";
import { createColumnHelper } from "@tanstack/react-table";
import { format } from "date-fns";
import type { useTranslations as UseTranslations } from "next-intl";

import { OTHER_VALUE_LABEL } from "@/components/attribute-input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { legacyTranslate } from "@/lib/utils";
import type { Attribute } from "@/types/attributes";
import type { Block } from "@/types/blocks";
import type {
  FlattenedParticipant,
  ParticipantAttributeValueType,
} from "@/types/participant";

import { EditParticipantButton } from "../components/buttons/edit-button";
import { FilterButton } from "../components/buttons/filter-button";
import { EditableCell } from "../components/table-ui/editable-cell";
import { SortHeader } from "../components/table-ui/sort-header";
import { formatAttributeValue } from "./utils";

const columnHelper = createColumnHelper<FlattenedParticipant>();

type TableTranslator = ReturnType<typeof UseTranslations<"Table">>;

function compareMultiSelectValues(
  left: string[],
  right: string[],
  locale: string,
) {
  for (let index = 0; index < Math.min(left.length, right.length); index++) {
    const comparison = left[index].localeCompare(right[index], locale);
    if (comparison !== 0) {
      return comparison;
    }
  }

  return left.length - right.length;
}

function getBaseColumns(t: TableTranslator) {
  return [
    columnHelper.display({
      id: "select",
      size: 40,
      minSize: 40,
      maxSize: 40,
      header: ({ table }) => (
        <Checkbox
          checked={
            table.getIsAllPageRowsSelected() ||
            (table.getIsSomePageRowsSelected() && "indeterminate")
          }
          onCheckedChange={(value) => {
            table.toggleAllPageRowsSelected(Boolean(value));
          }}
          aria-label={t("selectAllPageRows")}
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => {
            row.toggleSelected(Boolean(value));
          }}
          aria-label={t("selectRow")}
        ></Checkbox>
      ),
      enableSorting: false,
      enableHiding: false,
      enableResizing: false,
    }),
    columnHelper.display({
      id: "no",
      size: 52,
      minSize: 52,
      maxSize: 52,
      header: t("rowNumberTitle"),
      cell: ({ row }) => {
        return row.index + 1;
      },
      enableSorting: false,
      enableHiding: false,
      enableResizing: false,
    }),
    columnHelper.accessor("email", {
      size: 200,
      minSize: 120,
      maxSize: 300,
      meta: { name: t("columnEmailTitle") },
      header: (info) => <SortHeader info={info} name={t("columnEmailTitle")} />,
      cell: (info) => <EditableCell info={info} />,
    }),
    columnHelper.display({
      id: "companion",
      size: 190,
      minSize: 140,
      maxSize: 320,
      meta: { name: t("columnCompanionTitle") },
      header: t("columnCompanionTitle"),
      enableSorting: false,
      cell: ({ row }) => {
        const { companionOfEmail, companionEmails } = row.original;
        if (companionOfEmail != null) {
          return (
            <Tooltip>
              <TooltipTrigger asChild>
                <Badge variant="secondary" className="max-w-full justify-start">
                  <span className="truncate">
                    {t("companionOf", { email: companionOfEmail })}
                  </span>
                </Badge>
              </TooltipTrigger>
              <TooltipContent>
                {t("companionOf", { email: companionOfEmail })}
              </TooltipContent>
            </Tooltip>
          );
        }
        if (companionEmails != null && companionEmails !== "") {
          const count = String(companionEmails).split(", ").length;
          return (
            <Tooltip>
              <TooltipTrigger asChild>
                <Badge variant="outline">
                  {t("withCompanions", { count })}
                </Badge>
              </TooltipTrigger>
              <TooltipContent>{companionEmails}</TooltipContent>
            </Tooltip>
          );
        }
        return null;
      },
    }),
    columnHelper.accessor("createdAt", {
      size: 160,
      minSize: 160,
      maxSize: 240,
      meta: { name: t("columnCreatedAtTitle") },
      header: (info) => (
        <SortHeader info={info} name={t("columnCreatedAtTitle")} />
      ),
      cell: (info) => format(new Date(info.getValue()), "yyyy-MM-dd'T'HH:mm"),
    }),
  ];
}

/** Separate function from `getBaseColumns` so that its added last */
function getGdprConsentColumn(t: TableTranslator) {
  return columnHelper.accessor("gdprConsentAt", {
    size: 160,
    minSize: 120,
    maxSize: 240,
    meta: { name: t("columnGdprConsentTitle") },
    sortingFn: "alphanumeric",
    header: (info) => (
      <SortHeader info={info} name={t("columnGdprConsentTitle")} />
    ),
    cell: (info) => {
      const consentAt = info.getValue();
      return consentAt == null ? (
        <span className="text-muted-foreground">{t("noGdprConsent")}</span>
      ) : (
        format(new Date(consentAt), "dd.MM.yyyy HH:mm")
      );
    },
  });
}

export function createColumns(
  attributes: Attribute[],
  blocks: (Block | null)[],
  t: TableTranslator,
  locale: string,
) {
  const attributeColumns = attributes
    .filter((attribute) => attribute.showInList)
    .map((attribute) =>
      columnHelper.accessor(attribute.uuid, {
        meta: {
          attribute,
          name: attribute.name,
          showInTable: attribute.showInList,
        },
        ...(["multiSelect", "block"].includes(attribute.type)
          ? { minSize: 240 }
          : {}),
        sortingFn:
          attribute.type === "multiSelect"
            ? (rowA, rowB, columnId) =>
                compareMultiSelectValues(
                  rowA.getValue<string[]>(columnId),
                  rowB.getValue<string[]>(columnId),
                  locale,
                )
            : attribute.type === "select"
              ? (rowA, rowB, columnId) =>
                  (
                    rowA.getValue<string | null | undefined>(columnId) ?? ""
                  ).localeCompare(
                    rowB.getValue<string | null | undefined>(columnId) ?? "",
                    locale,
                  )
              : attribute.type === "block"
                ? (rowA, rowB, columnId) => {
                    const leftValue = formatAttributeValue(
                      rowA.getValue<ParticipantAttributeValueType>(columnId),
                      "block",
                      attribute.uuid,
                      blocks,
                    );
                    const rightValue = formatAttributeValue(
                      rowB.getValue<ParticipantAttributeValueType>(columnId),
                      "block",
                      attribute.uuid,
                      blocks,
                    );

                    return String(leftValue ?? "").localeCompare(
                      String(rightValue ?? ""),
                      locale,
                    );
                  }
                : undefined,
        filterFn: (
          row: Row<FlattenedParticipant>,
          columnId: string,
          filterValue: ParticipantAttributeValueType[],
        ) => {
          if (filterValue.length === 0) {
            return true;
          }
          const rowValue = row.original[columnId] ?? null;

          // Multiselect case has to be handled separately

          if (rowValue !== null && attribute.type === "multiSelect") {
            const values = Array.isArray(rowValue)
              ? rowValue
              : [String(rowValue)];
            const hasOtherValue = values.some((value) => {
              return (
                value.trim() !== "" &&
                !(attribute.config.options ?? []).some(
                  (option) => option.trim() === value.trim(),
                )
              );
            });

            return filterValue.some((value) =>
              value === OTHER_VALUE_LABEL &&
              attribute.config.allowOther === true
                ? hasOtherValue
                : values.includes(String(value)),
            );
          }

          if (rowValue !== null && attribute.type === "block") {
            const values = Array.isArray(rowValue)
              ? rowValue
              : [String(rowValue)];
            return filterValue.some((value) => values.includes(String(value)));
          }

          // Checkbox values are booleans from the backend, but strings after editing in the table
          if (rowValue !== null && attribute.type === "checkbox") {
            return filterValue.includes(String(rowValue));
          }

          // Special case when attribute of single select type is set empty
          // Check implementation of AttributeInput for explanation
          if (rowValue == null && filterValue.includes(null)) {
            return true;
          }

          if (attribute.type === "select") {
            const isOtherValue =
              attribute.config.allowOther === true &&
              typeof rowValue === "string" &&
              rowValue.trim() !== "" &&
              !(attribute.config.options ?? []).some(
                (option) => option.trim() === rowValue.trim(),
              );

            return (
              (filterValue.includes(OTHER_VALUE_LABEL) && isOtherValue) ||
              filterValue.includes(rowValue)
            );
          }

          return filterValue.includes(rowValue);
        },
        header: (info) => (
          <div className="flex items-center gap-1">
            <FilterButton
              attributeType={attribute.type}
              allowOther={attribute.config.allowOther}
              options_={attribute.config.options}
              blocks={blocks}
              column={info.column}
              attributeUuid={attribute.uuid}
            />
            <div className="min-w-0 flex-1">
              <SortHeader
                info={info}
                name={legacyTranslate(attribute.name, locale)}
                truncate
              />
            </div>
          </div>
        ),
        cell: (info) => (
          <EditableCell info={info} attribute={attribute} blocks={blocks} />
        ),
      }),
    );

  const editColumn = columnHelper.display({
    id: "edit",
    cell: ({ row, table }) => <EditParticipantButton row={row} table={table} />,
    size: 48,
    minSize: 48,
    maxSize: 48,
    enableSorting: false,
    enableHiding: false,
    enableResizing: false,
  });

  return [
    ...getBaseColumns(t),
    ...attributeColumns,
    getGdprConsentColumn(t),
    editColumn,
  ];
}

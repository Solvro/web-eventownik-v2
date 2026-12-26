import type { Row } from "@tanstack/react-table";
import { createColumnHelper } from "@tanstack/react-table";
import { format } from "date-fns";
import type { useTranslations as UseTranslations } from "next-intl";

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
import { FilterButton, FilterMenu } from "../components/buttons/filter-button";
import { EditableCell } from "../components/table-ui/editable-cell";
import { SortHeader } from "../components/table-ui/sort-header";

const columnHelper = createColumnHelper<FlattenedParticipant>();

type TableTranslator = ReturnType<typeof UseTranslations<"Table">>;

/** Whether a participant came alone, brought companions or is someone's companion */
type CompanionRole = "solo" | "withCompanions" | "companion";

function getCompanionRole(row: FlattenedParticipant): CompanionRole {
  if (row.companionOfEmail != null) {
    return "companion";
  }
  return row.companionEmails != null && row.companionEmails !== ""
    ? "withCompanions"
    : "solo";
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
    columnHelper.accessor(getCompanionRole, {
      id: "companion",
      size: 190,
      minSize: 140,
      maxSize: 320,
      meta: { name: t("columnCompanionTitle") },
      enableSorting: false,
      // The role values are internal, searching for them would match every row
      enableGlobalFilter: false,
      filterFn: (row, columnId, filterValue: CompanionRole[]) =>
        filterValue.length === 0 ||
        filterValue.includes(row.getValue<CompanionRole>(columnId)),
      header: (info) => (
        <div className="flex items-center gap-1">
          <FilterMenu
            column={info.column}
            options={[
              { label: t("filterWithoutCompanion"), value: "solo" },
              {
                label: t("filterWithCompanion"),
                value: "withCompanions",
              },
              { label: t("filterCompanionParticipant"), value: "companion" },
            ]}
          />
          <span className="min-w-0 flex-1 truncate">
            {t("columnCompanionTitle")}
          </span>
        </div>
      ),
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
          const count = companionEmails.split(", ").length;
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
      cell: (info) => info.getValue(),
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
          // We need to unwrap multiselect value from "v1,v2" to ["v1","v2"]
          if (rowValue !== null && attribute.type === "multiSelect") {
            const rawValue = String(row.original[columnId]);
            const normalized = rawValue
              .replaceAll(/^{|}$/g, "")
              .replaceAll('"', "");
            const values = new Set(
              normalized === "" ? [] : normalized.split(","),
            );
            return filterValue.some((value) => values.has(value as string));
          }

          // Checkbox values are booleans from the backend, but strings after editing in the table
          if (rowValue !== null && attribute.type === "checkbox") {
            return filterValue.includes(String(rowValue));
          }

          // Special case when attribute of single select type is set empty
          // Check implementation of AttributeInput for explanation
          if (rowValue === " " && filterValue.includes(null)) {
            return true;
          }

          return filterValue.includes(rowValue);
        },
        header: (info) => (
          <div className="flex items-center gap-1">
            <FilterButton
              attributeType={attribute.type}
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

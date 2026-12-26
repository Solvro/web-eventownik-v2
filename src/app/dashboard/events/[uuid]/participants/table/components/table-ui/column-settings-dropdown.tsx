/* eslint-disable unicorn/prevent-abbreviations */
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import type { DragEndEvent } from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { DropdownMenuTrigger } from "@radix-ui/react-dropdown-menu";
import type { Column, Table } from "@tanstack/react-table";
import { Columns3Cog, GripVertical } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
} from "@/components/ui/dropdown-menu";
import { legacyTranslate } from "@/lib/utils";
import type { FlattenedParticipant } from "@/types/participant";

interface ColumnVisibilityDropdownProps {
  table: Table<FlattenedParticipant>;
}

interface SortableColumnItemProps {
  column: Column<FlattenedParticipant>;
  locale: string;
}

function SortableColumnItem({ column, locale }: SortableColumnItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: column.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex items-center justify-between"
    >
      <DropdownMenuCheckboxItem
        className="w-full"
        checked={column.getIsVisible()}
        onCheckedChange={(value) => {
          column.toggleVisibility(value);
        }}
        onSelect={(e) => {
          e.preventDefault();
        }}
      >
        {legacyTranslate(column.columnDef.meta?.name ?? column.id, locale)}
      </DropdownMenuCheckboxItem>
      <GripVertical
        size={18}
        className="text-muted-foreground cursor-grab active:cursor-grabbing"
        {...attributes}
        {...listeners}
      />
    </div>
  );
}

export function ColumnSettingsDropdown({
  table,
}: ColumnVisibilityDropdownProps) {
  const t = useTranslations("Table");
  const locale = useLocale();

  const sensors = useSensors(useSensor(PointerSensor));

  const columns = table.getAllColumns().filter((column) => column.getCanHide());

  // The saved order can miss columns added later (e.g. new attributes), so keep
  // those after the saved ones, the same way the table renders them
  const allColumnIds = table.getAllLeafColumns().map((col) => col.id);
  const savedOrder = table.getState().columnOrder;
  const columnOrder = [
    ...savedOrder.filter((id) => allColumnIds.includes(id)),
    ...allColumnIds.filter((id) => !savedOrder.includes(id)),
  ];

  const orderedColumns = columns.toSorted(
    (a, b) => columnOrder.indexOf(a.id) - columnOrder.indexOf(b.id),
  );

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (over == null || active.id === over.id) {
      return;
    }

    const oldIndex = columnOrder.indexOf(active.id as string);
    const newIndex = columnOrder.indexOf(over.id as string);

    table.setColumnOrder(arrayMove(columnOrder, oldIndex, newIndex));
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild className="h-10">
        <Button variant={"outline"}>
          <Columns3Cog />
          {t("columnSelectionDropdownTitle")}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={orderedColumns.map((col) => col.id)}
            strategy={verticalListSortingStrategy}
          >
            {orderedColumns.map((column) => (
              <SortableColumnItem
                key={column.id}
                column={column}
                locale={locale}
              />
            ))}
          </SortableContext>
        </DndContext>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

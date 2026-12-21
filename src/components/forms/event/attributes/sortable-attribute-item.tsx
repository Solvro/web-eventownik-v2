import { useSortable } from "@dnd-kit/react/sortable";
import { GripVertical, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import type { Attribute } from "@/types/attributes";

import { AttributeItem } from "./attribute-item";

interface SortableAttributeItemProps {
  id: string;
  attribute: Attribute;
  index: number;
  onRemove: () => void;
  onUpdateItem?: (index: number, value: Attribute) => void;
}

export function SortableAttributeItem({
  id,
  index,
  onRemove,
  ...props
}: SortableAttributeItemProps) {
  const { ref, handleRef } = useSortable({
    id,
    index,
  });

  const t = useTranslations("EventDetails");

  return (
    <div ref={ref}>
      <div className="flex flex-col gap-2 rounded-md border border-slate-500 p-4">
        <div className="flex w-full items-center border-b pb-2">
          <Button
            size="icon"
            aria-label={t("moveAttribute")}
            className="text-muted-foreground hover:bg-accent cursor-move rounded-xl border border-dashed bg-transparent pointer-coarse:hidden"
            ref={handleRef}
          >
            <GripVertical />
          </Button>
          <Button
            size="icon"
            onClick={onRemove}
            variant="destructive"
            className="bg-background hover:bg-destructive/10 ml-auto border border-red-500 text-red-500"
          >
            <Trash2 />
          </Button>
        </div>

        <AttributeItem {...props} index={index} />
      </div>
    </div>
  );
}

SortableAttributeItem.displayName = "SortableAttributeItem";

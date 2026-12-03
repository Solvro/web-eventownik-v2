"use client";

import { Download, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { exportData } from "@/app/dashboard/events/[uuid]/participants/actions";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useToast } from "@/hooks/use-toast";
import { translateOrFallback } from "@/i18n/utils";
import { downloadFile } from "@/lib/utils";

export function ExportButton({ eventUuid }: { eventUuid: string }) {
  const t = useTranslations("Export");
  const { toast } = useToast();
  const [isQuerying, setIsQuerying] = useState(false);

  async function handleExport(includeConsent: boolean) {
    try {
      setIsQuerying(true);
      const result = await exportData(eventUuid, includeConsent);
      setIsQuerying(false);

      if (!result.success) {
        toast({
          variant: "destructive",
          title: t("failed"),
          description:
            translateOrFallback(t, result.error?.key) ?? t("unknownError"),
        });
        return;
      }

      if (result.file != null) {
        downloadFile(result.file, "participants.xlsx");
      }
    } catch (error) {
      setIsQuerying(false);
      console.error(error);
      toast({
        variant: "destructive",
        title: t("failed"),
        description: t("tryAgain"),
      });
    }
  }

  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button
              size="icon"
              variant="outline"
              disabled={isQuerying}
              aria-label={t("exportToExcel")}
            >
              {isQuerying ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download />
              )}
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent>{t("exportToExcel")}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" className="max-w-xs">
        <DropdownMenuItem
          onSelect={() => {
            void handleExport(false);
          }}
        >
          {t("exportParticipants")}
        </DropdownMenuItem>
        <DropdownMenuItem
          className="flex-col items-start gap-0.5"
          onSelect={() => {
            void handleExport(true);
          }}
        >
          <span>{t("exportWithConsent")}</span>
          <span className="text-muted-foreground text-xs">
            {t("exportWithConsentDescription")}
          </span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

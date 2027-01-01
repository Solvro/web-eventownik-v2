"use client";

import { Loader2, Paperclip, Trash2 } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useId, useRef } from "react";
import type { ChangeEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { EmailAttachments } from "@/hooks/use-email-attachments";
import {
  EMAIL_ATTACHMENT_ACCEPT,
  EMAIL_ATTACHMENT_MAX_COUNT,
  EMAIL_ATTACHMENT_MAX_FILE_SIZE_MB,
  EMAIL_ATTACHMENT_MAX_TOTAL_SIZE_MB,
} from "@/lib/email-attachments";
import { cn } from "@/lib/utils";

const BYTES_PER_KB = 1024;
const BYTES_PER_MB = BYTES_PER_KB * 1024;

const LIMITS = {
  maxFileSize: EMAIL_ATTACHMENT_MAX_FILE_SIZE_MB,
  maxTotalSize: EMAIL_ATTACHMENT_MAX_TOTAL_SIZE_MB,
  maxCount: EMAIL_ATTACHMENT_MAX_COUNT,
};

/** The attachments section of the email template forms */
export function EmailAttachmentsField({
  attachments,
  disabled = false,
  className,
}: {
  attachments: EmailAttachments;
  /** Set while the template is being saved */
  disabled?: boolean;
  className?: string;
}) {
  const t = useTranslations("EmailAttachments");
  const format = useFormatter();
  const headingId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const { items, errors, isUploading, addFiles, removeItem } = attachments;

  function formatSize(size: number) {
    return size < BYTES_PER_MB
      ? `${format.number(Math.ceil(size / BYTES_PER_KB))} KB`
      : `${format.number(size / BYTES_PER_MB, { maximumFractionDigits: 1 })} MB`;
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const files = [...(event.target.files ?? [])];
    // Lets the user pick the same file again, e.g. after a failed upload
    event.target.value = "";
    if (files.length > 0) {
      void addFiles(files);
    }
  }

  return (
    <section
      aria-labelledby={headingId}
      className={cn("flex flex-col gap-3", className)}
    >
      <div className="space-y-1">
        <h3
          id={headingId}
          className="flex items-center gap-2 text-sm font-medium"
        >
          <Paperclip className="size-4" /> {t("title")}
        </h3>
        <p className="text-muted-foreground text-xs">{t("limits", LIMITS)}</p>
      </div>

      {items.length > 0 && (
        <ul className="flex flex-col gap-2">
          {items.map((item) => (
            <li
              key={item.key}
              className="flex items-center gap-2 rounded-md border py-1 pr-1 pl-3 text-sm"
            >
              <span className="min-w-0 grow truncate" title={item.name}>
                {item.name}
              </span>
              <span className="text-muted-foreground shrink-0 text-xs">
                {formatSize(item.size)}
              </span>
              {item.id === null ? (
                <span role="status" className="shrink-0 p-2">
                  <Loader2 className="size-4 animate-spin" />
                  <span className="sr-only">
                    {t("uploading", { name: item.name })}
                  </span>
                </span>
              ) : (
                <Button
                  type="button"
                  variant="eventGhost"
                  size="icon"
                  className="size-8 shrink-0"
                  disabled={disabled}
                  aria-label={t("remove", { name: item.name })}
                  onClick={() => {
                    void removeItem(item);
                  }}
                >
                  <Trash2 />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      {errors.length > 0 && (
        <ul
          role="alert"
          aria-label={t("errorsLabel")}
          className="space-y-1 text-sm wrap-anywhere text-red-500"
        >
          {errors.map(({ fileName, reason }, index) => (
            <li key={`${fileName}-${index.toString()}`}>
              {t(reason, { ...LIMITS, name: fileName })}
            </li>
          ))}
        </ul>
      )}

      <Input
        ref={inputRef}
        type="file"
        multiple
        accept={EMAIL_ATTACHMENT_ACCEPT}
        className="hidden"
        aria-label={t("chooseFiles")}
        disabled={disabled || isUploading}
        onChange={handleFileChange}
      />
      <Button
        type="button"
        variant="outline"
        className="w-fit"
        disabled={disabled || isUploading}
        onClick={() => {
          inputRef.current?.click();
        }}
      >
        <Paperclip /> {t("add")}
      </Button>
    </section>
  );
}

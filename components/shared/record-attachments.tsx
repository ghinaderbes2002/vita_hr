"use client";

// Photos and PDFs on any record, given that record's four attachment calls.
// Same look and rules as the potential clients' attachments.

import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useFormatter } from "next-intl";
import { FileText, Loader2, Paperclip, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { apiErrorMessage } from "@/lib/api/api-errors";

export interface RecordAttachment {
  id: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  uploadedAt?: string;
  /** The uploader's user id. */
  uploadedBy?: string | null;
}

export interface RecordAttachmentsApi {
  list: () => Promise<RecordAttachment[]>;
  upload: (file: File) => Promise<RecordAttachment>;
  /** The file itself. An <img src> cannot carry the token, so it is shown through an object URL. */
  download: (attachmentId: string) => Promise<Blob>;
  remove: (attachmentId: string) => Promise<void>;
}

/** What the server accepts on upload. */
export const ATTACHMENT_TYPES = ["image/jpeg", "image/png", "application/pdf"];
export const ATTACHMENT_MAX_BYTES = 10 * 1024 * 1024;
const ACCEPT = ".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf";
/** Long enough for the new tab to have read the blob. */
const BLOB_TTL_MS = 60_000;

const fmtSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

/**
 * The bytes typed as what the record says they are, and only when that is a
 * type the server accepts. A blob opened in a tab runs on this app's origin,
 * so it must never be typed as anything a browser would execute.
 */
function safeBlob(blob: Blob, mimeType: string): Blob {
  const type = ATTACHMENT_TYPES.includes(mimeType) ? mimeType : "application/octet-stream";
  return new Blob([blob], { type });
}

/** Keeps the files the server would accept; tells the user about the rest. */
export function acceptableFiles(files: File[]): File[] {
  const wrongType = files.filter((f) => !ATTACHMENT_TYPES.includes(f.type));
  const tooLarge = files.filter((f) => ATTACHMENT_TYPES.includes(f.type) && f.size > ATTACHMENT_MAX_BYTES);
  if (wrongType.length > 0) {
    toast.error(`نوع الملف غير مسموح (JPG أو PNG أو PDF فقط): ${wrongType.map((f) => f.name).join("، ")}`);
  }
  if (tooLarge.length > 0) {
    toast.error(`الملفات التالية أكبر من 10MB: ${tooLarge.map((f) => f.name).join("، ")}`);
  }
  return files.filter((f) => !wrongType.includes(f) && !tooLarge.includes(f));
}

function AttachmentCard({
  att, api, canDelete, onDelete,
}: {
  att: RecordAttachment;
  api: RecordAttachmentsApi;
  canDelete: boolean;
  onDelete: () => void;
}) {
  const isImage = att.mimeType?.startsWith("image/");
  const format = useFormatter();
  const uploadedAt = att.uploadedAt ? new Date(att.uploadedAt) : null;
  const [thumbUrl, setThumbUrl] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);

  // Images load straight away for the thumbnail; a PDF only when it is opened.
  useEffect(() => {
    if (!isImage) return;
    let url: string | undefined;
    api.download(att.id)
      .then((blob) => { url = URL.createObjectURL(safeBlob(blob, att.mimeType)); setThumbUrl(url); })
      .catch(() => {});
    return () => { if (url) URL.revokeObjectURL(url); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `api` is rebuilt each render; the attachment is what matters
  }, [att.id, att.mimeType, isImage]);

  const open = async () => {
    if (thumbUrl) { window.open(thumbUrl, "_blank"); return; }
    // The tab has to open inside the click itself; opened after the await it
    // counts as a popup and is blocked. It stays blank until the bytes land.
    const tab = window.open("", "_blank");
    setOpening(true);
    try {
      const blob = await api.download(att.id);
      const url = URL.createObjectURL(safeBlob(blob, att.mimeType));
      if (tab) tab.location.href = url;
      else window.open(url, "_blank");
      setTimeout(() => URL.revokeObjectURL(url), BLOB_TTL_MS);
    } catch {
      tab?.close();
      toast.error("تعذّر فتح المرفق");
    } finally {
      setOpening(false);
    }
  };

  return (
    <div className="group relative overflow-hidden rounded-lg border transition-colors hover:border-primary">
      <button type="button" onClick={open} className="block w-full text-right" title={att.fileName}>
        {isImage ? (
          thumbUrl
            ? <img src={thumbUrl} alt={att.fileName} className="h-24 w-full bg-muted object-cover" />
            : <div className="flex h-24 w-full items-center justify-center bg-muted">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
        ) : (
          <div className="flex h-24 w-full flex-col items-center justify-center gap-1 bg-muted">
            {opening
              ? <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              : <FileText className="h-6 w-6 text-muted-foreground" />}
            <span className="font-mono text-xs font-semibold text-muted-foreground">PDF</span>
          </div>
        )}
        <div className="border-t bg-background p-2">
          <p className="truncate text-xs font-medium" dir="auto">{att.fileName}</p>
          <p className="text-xs text-muted-foreground">
            {[
              att.fileSize > 0 ? fmtSize(att.fileSize) : null,
              uploadedAt && !Number.isNaN(uploadedAt.getTime())
                ? format.dateTime(uploadedAt, { dateStyle: "short", timeStyle: "short" })
                : null,
            ].filter(Boolean).join(" · ")}
          </p>
        </div>
      </button>
      {canDelete && (
        <button
          type="button"
          onClick={onDelete}
          aria-label="حذف المرفق"
          className="absolute left-1 top-1 flex h-6 w-6 items-center justify-center rounded bg-destructive/80 opacity-0 transition-opacity hover:bg-destructive focus-visible:opacity-100 group-hover:opacity-100"
        >
          <Trash2 className="h-3 w-3 text-white" />
        </button>
      )}
    </div>
  );
}

/** The attachments of a saved record: list, upload, open, delete. */
export function RecordAttachments({
  queryKey, api, canView, canUpload, canDelete,
}: {
  /** Unique to the record, e.g. ["purchase-invoices", id, "attachments"]. */
  queryKey: unknown[];
  api: RecordAttachmentsApi;
  canView: boolean;
  canUpload: boolean;
  /** Per attachment, e.g. only the uploader's own. */
  canDelete: (att: RecordAttachment) => boolean;
}) {
  const qc = useQueryClient();
  const { data: attachments = [], isLoading } = useQuery({ queryKey, queryFn: api.list, enabled: canView });
  const refresh = () => qc.invalidateQueries({ queryKey });
  const upload = useMutation({
    mutationFn: api.upload,
    onSuccess: (_d, file) => { refresh(); toast.success(`تم رفع «${file.name}»`); },
    onError: (e, file) => toast.error(apiErrorMessage(e, `تعذّر رفع «${file.name}»`)),
  });
  const remove = useMutation({
    mutationFn: api.remove,
    onSuccess: () => { refresh(); toast.success("تم حذف المرفق"); },
    onError: (e) => toast.error(apiErrorMessage(e, "تعذّر حذف المرفق")),
  });
  const fileRef = useRef<HTMLInputElement>(null);
  const [toDelete, setToDelete] = useState<RecordAttachment | null>(null);

  if (!canView && !canUpload) return null;

  const handleFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = acceptableFiles(Array.from(e.target.files ?? []));
    e.target.value = "";
    // One at a time, so each failure gets its own message and the rest still land.
    for (const file of files) {
      try { await upload.mutateAsync(file); } catch { /* toasted */ }
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1 text-xs text-muted-foreground">
          <Paperclip className="h-3.5 w-3.5" />
          المرفقات{canView && attachments.length > 0 ? ` (${attachments.length})` : ""}
        </p>
        {canUpload && (
          <>
            <input ref={fileRef} type="file" multiple accept={ACCEPT} className="hidden" onChange={handleFiles} />
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 gap-1.5"
              disabled={upload.isPending}
              onClick={() => fileRef.current?.click()}
            >
              {upload.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
              {upload.isPending ? "جارٍ الرفع..." : "رفع مرفق"}
            </Button>
          </>
        )}
      </div>

      {!canView ? null : isLoading ? (
        <div className="flex justify-center py-4">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      ) : attachments.length === 0 ? (
        <p className="rounded-md border border-dashed p-3 text-center text-xs text-muted-foreground">
          لا توجد مرفقات. {canUpload && "يمكن رفع صور أو ملفات PDF حتى 10MB."}
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {attachments.map((att) => (
            <AttachmentCard
              key={att.id}
              att={att}
              api={api}
              canDelete={canDelete(att)}
              onDelete={() => setToDelete(att)}
            />
          ))}
        </div>
      )}

      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => { if (!o) setToDelete(null); }}
        title="حذف المرفق"
        description={toDelete ? `سيتم حذف «${toDelete.fileName}» نهائياً.` : undefined}
        confirmText="حذف"
        variant="destructive"
        onConfirm={() => { if (toDelete) remove.mutate(toDelete.id); setToDelete(null); }}
      />
    </div>
  );
}

/**
 * Files chosen while the record is being created. Nothing is uploaded here —
 * the record has no id yet — so the caller uploads them once it is saved.
 */
export function PendingAttachmentsPicker({
  files, onChange, disabled, hint = "صور أو ملفات PDF حتى 10MB. تُرفع بعد الحفظ.",
}: {
  files: File[];
  onChange: (files: File[]) => void;
  disabled?: boolean;
  hint?: string;
}) {
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = acceptableFiles(Array.from(e.target.files ?? []));
    e.target.value = "";
    const names = new Set(files.map((f) => f.name));
    onChange([...files, ...picked.filter((f) => !names.has(f.name))]);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1 text-xs text-muted-foreground">
          <Paperclip className="h-3.5 w-3.5" />
          المرفقات{files.length > 0 ? ` (${files.length})` : ""}
        </p>
        <input ref={fileRef} type="file" multiple accept={ACCEPT} className="hidden" onChange={handleFiles} />
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 gap-1.5"
          disabled={disabled}
          onClick={() => fileRef.current?.click()}
        >
          <Upload className="h-3.5 w-3.5" />
          إضافة مرفق
        </Button>
      </div>
      {files.length === 0 ? (
        <p className="rounded-md border border-dashed p-3 text-center text-xs text-muted-foreground">{hint}</p>
      ) : (
        <ul className="space-y-1">
          {files.map((f) => (
            <li key={f.name} className="flex items-center gap-2 rounded-md border px-2 py-1.5 text-xs">
              <FileText className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              <span className="flex-1 truncate" dir="auto">{f.name}</span>
              <span className="shrink-0 text-muted-foreground">{fmtSize(f.size)}</span>
              <button
                type="button"
                aria-label={`إزالة ${f.name}`}
                disabled={disabled}
                onClick={() => onChange(files.filter((x) => x !== f))}
                className="text-muted-foreground hover:text-destructive disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

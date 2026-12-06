"use client";

// Picks one file, uploads it through /api/upload and hands back its URL.
// Shared by the leave request and the cash transaction forms.

import { useRef, useState } from "react";
import { Loader2, Paperclip, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/lib/stores/auth-store";

export function FilePicker({ value, onChange, labels }: {
  value: string;
  onChange: (url: string) => void;
  labels: { attachFile: string; changeAttachment: string; attachment: string; uploadError: string };
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [fileName, setFileName] = useState<string>("");
  const { accessToken } = useAuthStore();

  const handleFile = async (file: File) => {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("titleAr", file.name);

      const res = await fetch("/api/upload", {
        method: "POST",
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
        body: fd,
      });

      if (!res.ok) throw new Error(`${res.status}`);

      const json = await res.json();
      if (json.fileUrl) {
        onChange(json.fileUrl);
        const rawName = json.fileName || file.name;
        // فك تشفير اسم الملف إذا كان محرفاً
        let decoded = rawName;
        if (/[À-ÿ]/.test(rawName) && !/[؀-ۿ]/.test(rawName)) {
          try {
            const bytes = new Uint8Array(rawName.length);
            for (let i = 0; i < rawName.length; i++) bytes[i] = rawName.charCodeAt(i) & 0xFF;
            decoded = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
          } catch { /* keep original */ }
        }
        setFileName(decoded);
      } else {
        throw new Error("no fileUrl");
      }
    } catch {
      toast.error(labels.uploadError);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex items-center gap-2">
      <input ref={inputRef} type="file" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
      <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()} disabled={uploading}>
        {uploading ? <Loader2 className="h-4 w-4 animate-spin ml-2" /> : <Paperclip className="h-4 w-4 ml-2" />}
        {value ? labels.changeAttachment : labels.attachFile}
      </Button>
      {value && (
        <div className="flex items-center gap-1 text-sm text-muted-foreground">
          <span className="max-w-40 truncate">{fileName || labels.attachment}</span>
          <button type="button" onClick={() => { onChange(""); setFileName(""); }} className="text-destructive hover:text-destructive/80">
            <X className="h-3 w-3" />
          </button>
        </div>
      )}
    </div>
  );
}

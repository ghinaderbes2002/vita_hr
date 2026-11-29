import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { toast } from "sonner";
import {
  mailApi,
  MailQueryParams,
  SendMailDto,
  SaveDraftDto,
  ForwardMailDto,
  EditMailDto,
  MailFolder,
  mailErrorMessage,
} from "@/lib/api/mail";

// New mail arrives on its own, so the inbox keeps polling — it used to ride
// on the global default that has since been removed.
/** The server's attachment rules; they change only with a deploy. */
export function useMailAllowedTypes() {
  return useQuery({
    queryKey: ["mail-allowed-types"],
    queryFn: () => mailApi.getAllowedAttachmentTypes(),
    staleTime: 60 * 60 * 1000,
  });
}

export function useInbox(params?: MailQueryParams) {
  return useQuery({
    queryKey: ["mail", "inbox", params],
    queryFn: () => mailApi.getInbox(params),
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });
}

export function useSent(params?: MailQueryParams) {
  return useQuery({
    queryKey: ["mail", "sent", params],
    queryFn: () => mailApi.getSent(params),
  });
}

export function useDrafts(params?: MailQueryParams) {
  return useQuery({
    queryKey: ["mail", "drafts", params],
    queryFn: () => mailApi.getDrafts(params),
  });
}

export function useArchive(params?: MailQueryParams) {
  return useQuery({
    queryKey: ["mail", "archive", params],
    queryFn: () => mailApi.getArchive(params),
  });
}

export function useTrash(params?: MailQueryParams) {
  return useQuery({
    queryKey: ["mail", "trash", params],
    queryFn: () => mailApi.getTrash(params),
  });
}

export function useMailMessage(messageId: string | null) {
  return useQuery({
    queryKey: ["mail", "message", messageId],
    queryFn: () => mailApi.getById(messageId!),
    enabled: !!messageId,
    refetchInterval: 10000,
  });
}

export function useMailThread(messageId: string | null) {
  return useQuery({
    queryKey: ["mail", "thread", messageId],
    queryFn: () => mailApi.getThread(messageId!),
    enabled: !!messageId,
    refetchInterval: 10000,
  });
}

/**
 * @param silentSuccess اكتم رسالة النجاح — تُستخدم عند وجود مرفقات، فالإرسال
 * لا يكتمل فعلياً إلا بعد رفعها، وإعلان النجاح قبلها كان مضللاً.
 */
export function useSendMail(silentSuccess = false) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: SendMailDto) => mailApi.send(dto),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["mail", "sent"] });
      qc.invalidateQueries({ queryKey: ["mail", "inbox"] });
      if (!silentSuccess) toast.success("تم إرسال الرسالة بنجاح");
    },
    onError: (error) => toast.error(mailErrorMessage(error, "فشل إرسال الرسالة")),
  });
}

export function useSaveDraft() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: SaveDraftDto) => mailApi.saveDraft(dto),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["mail", "drafts"] });
      toast.success("تم حفظ المسودة");
    },
    onError: (error) => toast.error(mailErrorMessage(error, "فشل حفظ المسودة")),
  });
}

/** A draft opened to keep writing it. Always fresh — another tab may have autosaved it. */
export function useMailDraft(id: string | null | undefined) {
  return useQuery({
    queryKey: ["mail", "draft", id],
    queryFn: () => mailApi.getDraft(id!),
    enabled: !!id,
    staleTime: 0,
    gcTime: 0,
  });
}

/** Sends a saved draft: it moves from drafts to sent as the same message. */
export function useSendDraft(silentSuccess = false) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => mailApi.sendDraft(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["mail", "drafts"] });
      qc.invalidateQueries({ queryKey: ["mail", "sent"] });
      qc.invalidateQueries({ queryKey: ["mail", "inbox"] });
      if (!silentSuccess) toast.success("تم إرسال الرسالة بنجاح");
    },
    onError: (error) => toast.error(mailErrorMessage(error, "فشل إرسال الرسالة")),
  });
}

export function useDeleteDraft() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => mailApi.deleteDraft(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["mail", "drafts"] }),
  });
}

export function useReplyMail() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ messageId, dto }: { messageId: string; dto: SendMailDto }) =>
      mailApi.reply(messageId, dto),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["mail", "sent"] });
      qc.invalidateQueries({ queryKey: ["mail", "inbox"] });
      toast.success("تم إرسال الرد بنجاح");
    },
    onError: (error) => toast.error(mailErrorMessage(error, "فشل إرسال الرد")),
  });
}

export function useReplyAllMail() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ messageId, dto }: { messageId: string; dto: SendMailDto }) =>
      mailApi.replyAll(messageId, dto),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["mail", "sent"] });
      qc.invalidateQueries({ queryKey: ["mail", "inbox"] });
      toast.success("تم إرسال الرد على الكل بنجاح");
    },
    onError: (error) => toast.error(mailErrorMessage(error, "فشل إرسال الرد")),
  });
}

export function useForwardMail() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ messageId, dto }: { messageId: string; dto: ForwardMailDto }) =>
      mailApi.forward(messageId, dto),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["mail", "sent"] });
      toast.success("تم تحويل الرسالة بنجاح");
    },
    onError: (error) => toast.error(mailErrorMessage(error, "فشل تحويل الرسالة")),
  });
}

export function useUpdateRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ messageIds, isRead }: { messageIds: string[]; isRead: boolean }) =>
      mailApi.updateRead(messageIds, isRead),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["mail"] }),
  });
}

export function useUpdateStar() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ messageIds, isStarred }: { messageIds: string[]; isStarred: boolean }) =>
      mailApi.updateStar(messageIds, isStarred),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["mail"] }),
  });
}

export function useMoveMail() {
  const qc = useQueryClient();

  const removeFromCache = (messageIds: string[]) => {
    qc.setQueriesData({ queryKey: ["mail"] }, (old: any) => {
      if (!old?.items) return old;
      const idSet = new Set(messageIds);
      const filtered = old.items.filter(
        (item: any) => !idSet.has(item.id) && !idSet.has(item.messageId),
      );
      return { ...old, items: filtered, total: Math.max(0, (old.total ?? 0) - (old.items.length - filtered.length)) };
    });
  };

  return useMutation({
    mutationFn: ({ messageIds, folder, archiveFolderId }: { messageIds: string[]; folder: MailFolder; archiveFolderId?: string }) =>
      mailApi.move(messageIds, folder, archiveFolderId),
    onSuccess: (_, { messageIds, folder }) => {
      removeFromCache(messageIds);
      qc.invalidateQueries({ queryKey: ["mail", folder.toLowerCase()] });
      if (folder === "ARCHIVE") toast.success("تم أرشفة الرسالة");
      else if (folder === "TRASH") toast.success("تم نقل الرسالة إلى المحذوفات");
    },
    onError: () => toast.error("فشلت العملية"),
  });
}

export function useDeleteMail() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (messageId: string) => mailApi.delete(messageId),
    onSuccess: (_, messageId) => {
      qc.setQueriesData({ queryKey: ["mail"] }, (old: any) => {
        if (!old?.items) return old;
        const filtered = old.items.filter(
          (item: any) => item.id !== messageId && item.messageId !== messageId,
        );
        return { ...old, items: filtered, total: Math.max(0, (old.total ?? 0) - (old.items.length - filtered.length)) };
      });
      qc.invalidateQueries({ queryKey: ["mail", "trash"] });
      toast.success("تم حذف الرسالة");
    },
    onError: () => toast.error("فشل حذف الرسالة"),
  });
}

export function useEditMail() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: EditMailDto }) => mailApi.edit(id, dto),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["mail", "message", data.id] });
      qc.invalidateQueries({ queryKey: ["mail", "sent"] });
      toast.success("تم تعديل الرسالة");
    },
    onError: () => toast.error("فشل تعديل الرسالة"),
  });
}

/** الرفع صار مستقلاً عن الرسالة — لا رسالة نُبطل كاشها هنا. */
export function useUploadAttachment(silentSuccess = false) {
  return useMutation({
    mutationFn: (file: File) => mailApi.uploadAttachment(file),
    onSuccess: () => {
      if (!silentSuccess) toast.success("تم رفع المرفق");
    },
    onError: (error: any) => {
      if (error.response?.data?.error?.code === "EMPTY_FILE") {
        toast.error("الملف فارغ أو لم يصل — يرجى اختيار الملف مرة ثانية");
      } else {
        toast.error("فشل رفع المرفق");
      }
    },
  });
}

let _audioCtx: AudioContext | null = null;

function getAudioCtx(): AudioContext {
  if (!_audioCtx) {
    _audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
  }
  return _audioCtx;
}

if (typeof window !== "undefined") {
  ["click", "keydown", "touchstart"].forEach((ev) =>
    window.addEventListener(ev, () => getAudioCtx().resume(), { passive: true }),
  );
}

function playTones(ctx: AudioContext) {
  [
    { freq: 880,  start: 0,    dur: 0.12 },
    { freq: 1100, start: 0.13, dur: 0.12 },
    { freq: 1320, start: 0.26, dur: 0.18 },
  ].forEach(({ freq, start, dur }) => {
    const osc  = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, ctx.currentTime + start);
    gain.gain.setValueAtTime(0.25, ctx.currentTime + start);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + dur);
    osc.start(ctx.currentTime + start);
    osc.stop(ctx.currentTime + start + dur);
  });
}

function playMailSound() {
  try {
    const ctx = getAudioCtx();
    if (ctx.state === "suspended") {
      ctx.resume().then(() => playTones(ctx));
    } else {
      playTones(ctx);
    }
  } catch {
    // browser blocked audio
  }
}

let _knownMailIds: Set<string> | null = null;

async function checkNewMail() {
  try {
    const data = await mailApi.getInbox({ page: 1, limit: 20 });
    const currentIds = new Set<string>(data.items.map((i: any) => i.messageId ?? i.id));
    if (_knownMailIds === null) {
      _knownMailIds = currentIds;
      return;
    }
    const newOnes = [...currentIds].filter((id) => !_knownMailIds!.has(id));
    if (newOnes.length > 0) {
      _knownMailIds = currentIds;
      playMailSound();
      toast.info(newOnes.length === 1 ? "لديك رسالة جديدة" : `لديك ${newOnes.length} رسائل جديدة`, {
        description: "البريد الداخلي",
      });
    }
  } catch {
    // silently ignore network errors
  }
}

export function useMailNotification() {
  useEffect(() => {
    checkNewMail();
    const id = setInterval(checkNewMail, 30_000);
    return () => clearInterval(id);
  }, []);
}

// Archive Folders
export function useArchiveFolders() {
  return useQuery({
    queryKey: ["mail", "archive-folders"],
    queryFn: () => mailApi.getArchiveFolders(),
    staleTime: 2 * 60 * 1000,
  });
}

export function useCreateArchiveFolder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => mailApi.createArchiveFolder(name),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["mail", "archive-folders"] });
      toast.success("تم إنشاء المجلد");
    },
    onError: () => toast.error("فشل إنشاء المجلد"),
  });
}

export function useDeleteArchiveFolder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => mailApi.deleteArchiveFolder(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["mail", "archive-folders"] });
      qc.invalidateQueries({ queryKey: ["mail", "archive"] });
      toast.success("تم حذف المجلد");
    },
    onError: () => toast.error("فشل حذف المجلد"),
  });
}

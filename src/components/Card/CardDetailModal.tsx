import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { Card } from "../../types";
import {
  cardDetailsFormSchema,
  checklistItemFormSchema,
  commentFormSchema,
  labelFormSchema,
  type CardDetailsForm,
  type ChecklistItemForm,
  type CommentForm,
  type LabelForm,
} from "../../schemas";
import { useShallow } from "zustand/react/shallow";
import { useBoardStore } from "../../store/boardStore";
import { useConfirm } from "../../hooks/useConfirm";
import { LabelPill } from "../ui/LabelPill";
import { ProgressBar } from "../ui/ProgressBar";
import { formatFullTime, formatRelativeTime } from "../../utils/time";
import { COLOR_BG, COLOR_OPTIONS } from "../../utils/colors";


const SECTION_TITLE = "mb-1 font-display text-[11px] font-bold uppercase tracking-wide text-ink-soft";
const INPUT = "rounded-sm border border-line/40 bg-white/60 px-2 py-1 text-sm outline-none focus:border-accent";
const PRIMARY_BTN =
  "rounded-sm bg-accent px-2 py-1 font-display text-[11px] font-bold uppercase text-ink disabled:cursor-not-allowed disabled:opacity-40";
const ERROR_TEXT = "mt-1 text-[11px] text-rust";

function toDetails(card: Card): CardDetailsForm {
  return {
    title: card.title,
    description: card.description ?? "",
    dueDate: card.dueDate ? card.dueDate.slice(0, 10) : "",
  };
}

export function CardDetailModal({ card, onClose }: { card: Card; onClose: () => void }) {
  const labels = useBoardStore(useShallow((state) => state.getLabels()));
  const updateCard = useBoardStore((state) => state.updateCard);
  const deleteCard = useBoardStore((state) => state.deleteCard);
  const archiveCard = useBoardStore((state) => state.archiveCard);
  const duplicateCard = useBoardStore((state) => state.duplicateCard);
  const setCardCover = useBoardStore((state) => state.setCardCover);
  const toggleCardLabel = useBoardStore((state) => state.toggleCardLabel);
  const addLabel = useBoardStore((state) => state.addLabel);
  const addChecklistItem = useBoardStore((state) => state.addChecklistItem);
  const toggleChecklistItem = useBoardStore((state) => state.toggleChecklistItem);
  const deleteChecklistItem = useBoardStore((state) => state.deleteChecklistItem);
  const addComment = useBoardStore((state) => state.addComment);
  const deleteComment = useBoardStore((state) => state.deleteComment);
  const confirm = useConfirm();

  const [addingLabel, setAddingLabel] = useState(false);
  const [showAllActivity, setShowAllActivity] = useState(false);

  // ===== ฟอร์ม 1: รายละเอียดการ์ด (title / description / due date) บันทึกพร้อมกันด้วยปุ่ม Save
  const details = useForm<CardDetailsForm>({
    resolver: zodResolver(cardDetailsFormSchema), // Zod ตรวจแทนกฎใน register
    defaultValues: toDetails(card),
    mode: "onChange", // ตรวจทุกครั้งที่พิมพ์ → แสดง error ทันที และ isValid อัปเดตตลอด
  });
  const { isDirty: detailsDirty, isValid: detailsValid, errors: detailsErrors } = details.formState;

  // values ที่ได้ผ่าน schema มาแล้ว: title ถูก .trim() ให้แล้ว ไม่ต้อง trim เอง
  function saveDetails(values: CardDetailsForm) {
    updateCard(card.id, {
      title: values.title,
      description: values.description,
      dueDate: values.dueDate || undefined,
    });
    details.reset(values);
  }

  // ===== ฟอร์ม 2: สร้าง label ใหม่
  const labelForm = useForm<LabelForm>({
    resolver: zodResolver(labelFormSchema),
    defaultValues: { name: "", color: "mustard" },
    mode: "onChange",
  });
  const selectedLabelColor = labelForm.watch("color"); // watch = อ่านค่าปัจจุบันแบบ re-render ตาม

  function closeLabelForm() {
    labelForm.reset();
    setAddingLabel(false);
  }

  function submitLabel(values: LabelForm) {
    addLabel(values.name, values.color);
    closeLabelForm();
  }

  // ===== ฟอร์ม 3: เพิ่ม checklist item
  const itemForm = useForm<ChecklistItemForm>({
    resolver: zodResolver(checklistItemFormSchema),
    defaultValues: { text: "" },
    mode: "onChange",
  });

  function submitItem(values: ChecklistItemForm) {
    addChecklistItem(card.id, values.text);
    itemForm.reset(); // ล้างช่องและสถานะ error/dirty ในคำสั่งเดียว
  }

  // ===== ฟอร์ม 4: คอมเมนต์
  const commentForm = useForm<CommentForm>({
    resolver: zodResolver(commentFormSchema),
    defaultValues: { text: "" },
    mode: "onChange",
  });

  function submitComment(values: CommentForm) {
    addComment(card.id, values.text);
    commentForm.reset();
  }

  // ===== ปิดโมดัล: ถ้ายังไม่ได้ Save ให้ถามก่อน (async เพราะต้อง "รอ" คำตอบจาก dialog)
  async function requestClose() {
    if (detailsDirty) {
      const discard = await confirm({
        title: "Discard unsaved changes?",
        message: "Your edits to the title, due date or description haven't been saved.",
        confirmLabel: "Discard",
        cancelLabel: "Keep editing",
        danger: true,
      });
      if (!discard) return;
    }
    onClose();
  }

  async function requestDelete() {
    const ok = await confirm({
      title: `Delete "${card.title}"?`,
      message: "This can't be undone. Archive keeps the card restorable.",
      confirmLabel: "Delete card",
      danger: true,
    });
    if (!ok) return;
    deleteCard(card.id);
    onClose();
  }

  // listener ของ Esc ผูกครั้งเดียว จึงเก็บ requestClose ตัวล่าสุด (ที่เห็น isDirty ล่าสุด) ไว้ใน ref
  // pattern เดียวกับ handlerRef ใน useHotkey
  const requestCloseRef = useRef(requestClose);
  useEffect(() => {
    requestCloseRef.current = requestClose;
  });

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") requestCloseRef.current();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // derived state
  const checklist = card.checklist ?? [];
  const doneCount = checklist.filter((item) => item.done).length;
  const comments = [...(card.comments ?? [])].reverse();
  const activity = [...(card.activity ?? [])].reverse();
  const visibleActivity = showAllActivity ? activity : activity.slice(0, 5);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 px-4 py-12"
      onClick={requestClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="index-card w-full max-w-lg px-6 pb-6 pt-5 text-ink shadow-2xl"
      >
        {card.cover && <div aria-hidden className={`-mx-6 -mt-5 mb-4 h-12 ${COLOR_BG[card.cover]}`} />}

        {/* ===== ฟอร์ม 1: handleSubmit จะเรียก saveDetails ก็ต่อเมื่อผ่าน validation ทุกช่อง */}
        <form onSubmit={details.handleSubmit(saveDetails)}>
          <div className="flex items-start justify-between gap-4">
            <div className="w-full">
              <textarea
                {...details.register("title")}
                rows={1}
                aria-invalid={detailsErrors.title ? true : undefined}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    details.handleSubmit(saveDetails)();
                  }
                }}
                className="w-full resize-none bg-transparent font-display text-lg font-bold leading-snug outline-none"
              />
              {detailsErrors.title && <p className={ERROR_TEXT}>{detailsErrors.title.message}</p>}
            </div>
            <button
              type="button"
              onClick={requestClose}
              aria-label="Close"
              className="shrink-0 rounded-sm px-2 py-1 font-display text-xs text-ink-soft hover:bg-surface-2"
            >
              ESC
            </button>
          </div>

          <div className="mt-4">
            <p className={SECTION_TITLE}>Due date</p>
            <input type="date" {...details.register("dueDate")} className={INPUT} />
            {detailsErrors.dueDate && <p className={ERROR_TEXT}>{detailsErrors.dueDate.message}</p>}
          </div>

          <div className="mt-4">
            <p className={SECTION_TITLE}>Description</p>
            <textarea
              {...details.register("description")}
              placeholder="Add more detail…"
              rows={4}
              className={`w-full resize-none ${INPUT} py-1.5`}
            />
            {detailsErrors.description && <p className={ERROR_TEXT}>{detailsErrors.description.message}</p>}
          </div>

          {/* แถบบันทึกโผล่เฉพาะเมื่อมีการแก้ (isDirty) */}
          {detailsDirty && (
            <div className="mt-2 flex items-center gap-3">
              <button type="submit" disabled={!detailsValid} className={PRIMARY_BTN}>
                Save
              </button>
              <button
                type="button"
                onClick={() => details.reset(toDetails(card))}
                className="font-display text-[11px] uppercase text-ink-soft hover:underline"
              >
                Discard
              </button>
              <span className="text-[11px] italic text-ink-soft">Unsaved changes</span>
            </div>
          )}
        </form>

        {/* ===== Labels */}
        <div className="mt-4">
          <p className={SECTION_TITLE}>Labels</p>
          <div className="flex flex-wrap items-center gap-1.5">
            {labels.map((l) => {
              const active = card.labelIds.includes(l.id);
              return (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => toggleCardLabel(card.id, l.id)}
                  className={active ? "" : "opacity-40 hover:opacity-70"}
                >
                  <LabelPill label={l} />
                </button>
              );
            })}
            {labels.length === 0 && !addingLabel && <span className="text-xs italic text-ink-soft">No labels yet.</span>}
            {!addingLabel && (
              <button
                type="button"
                onClick={() => setAddingLabel(true)}
                className="rounded-sm px-2 py-0.5 font-display text-[11px] font-bold uppercase tracking-wide text-ink-soft ring-1 ring-line/40 hover:bg-surface-2"
              >
                + New label
              </button>
            )}
          </div>

          {addingLabel && (
            <form onSubmit={labelForm.handleSubmit(submitLabel)} className="mt-2 flex flex-wrap items-center gap-2">
              <input
                autoFocus
                {...labelForm.register("name")}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    e.stopPropagation();
                    closeLabelForm();
                  }
                }}
                placeholder="Label name…"
                className={INPUT}
              />
              <div className="flex gap-1" role="radiogroup" aria-label="Label color">
                {COLOR_OPTIONS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={selectedLabelColor === c}
                    aria-label={c}
                    // setValue = เขียนค่าลงฟอร์มจากโค้ด (สำหรับ UI ที่ไม่ใช่ input มาตรฐาน)
                    onClick={() => labelForm.setValue("color", c)}
                    className={`h-5 w-5 rounded-full ring-2 ${COLOR_BG[c]} ${
                      selectedLabelColor === c ? "ring-ink" : "ring-transparent"
                    }`}
                  />
                ))}
              </div>
              <button type="submit" disabled={!labelForm.formState.isValid} className={PRIMARY_BTN}>
                Add
              </button>
              <button type="button" onClick={closeLabelForm} className="font-display text-[11px] uppercase text-ink-soft">
                Cancel
              </button>
              {labelForm.formState.errors.name && (
                <p className={`w-full ${ERROR_TEXT}`}>{labelForm.formState.errors.name.message}</p>
              )}
            </form>
          )}
        </div>

        {/* ===== Cover (ปุ่มกดแล้วบันทึกทันที ไม่ใช่ฟอร์ม) */}
        <div className="mt-4">
          <p className={SECTION_TITLE}>Cover</p>
          <div className="flex items-center gap-1.5">
            {COLOR_OPTIONS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCardCover(card.id, c)}
                aria-label={`Cover ${c}`}
                aria-pressed={card.cover === c}
                className={`h-6 w-10 rounded-sm ring-2 ring-offset-1 ${COLOR_BG[c]} ${
                  card.cover === c ? "ring-ink" : "ring-transparent hover:ring-line/50"
                }`}
              />
            ))}
            {card.cover && (
              <button
                type="button"
                onClick={() => setCardCover(card.id, undefined)}
                className="ml-1 font-display text-[11px] uppercase text-ink-soft hover:underline"
              >
                Remove
              </button>
            )}
          </div>
        </div>

        {/* ===== Checklist */}
        <div className="mt-4">
          <div className="mb-1 flex items-center justify-between">
            <p className="font-display text-[11px] font-bold uppercase tracking-wide text-ink-soft">Checklist</p>
            {checklist.length > 0 && (
              <span className="font-display text-[11px] text-ink-soft">
                {doneCount}/{checklist.length}
              </span>
            )}
          </div>

          {checklist.length > 0 && (
            <div className="mb-2">
              <ProgressBar done={doneCount} total={checklist.length} />
            </div>
          )}

          <ul className="flex flex-col gap-1">
            {checklist.map((item) => (
              <li key={item.id} className="group flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={item.done}
                  onChange={() => toggleChecklistItem(card.id, item.id)}
                  className="h-4 w-4 accent-[var(--color-pine)]"
                />
                <span className={`flex-1 text-sm ${item.done ? "text-ink-soft line-through" : ""}`}>{item.text}</span>
                <button
                  type="button"
                  onClick={() => deleteChecklistItem(card.id, item.id)}
                  aria-label={`Delete ${item.text}`}
                  className="hidden rounded-sm px-1 text-xs text-ink-soft hover:bg-surface-2 group-hover:block"
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>

          <form onSubmit={itemForm.handleSubmit(submitItem)} className="mt-2 flex items-center gap-2">
            <input {...itemForm.register("text")} placeholder="Add an item…" className={`flex-1 ${INPUT}`} />
            <button type="submit" disabled={!itemForm.formState.isValid} className={PRIMARY_BTN}>
              Add
            </button>
          </form>
          {itemForm.formState.errors.text && <p className={ERROR_TEXT}>{itemForm.formState.errors.text.message}</p>}
        </div>

        {/* ===== Comments */}
        <div className="mt-4">
          <p className={SECTION_TITLE}>Comments{comments.length > 0 ? ` (${comments.length})` : ""}</p>
          <form onSubmit={commentForm.handleSubmit(submitComment)}>
            <textarea
              {...commentForm.register("text")}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                  e.preventDefault();
                  commentForm.handleSubmit(submitComment)();
                }
              }}
              placeholder="Write a comment… (Ctrl+Enter to post)"
              rows={2}
              className={`w-full resize-none ${INPUT} py-1.5`}
            />
            {commentForm.formState.errors.text && (
              <p className={ERROR_TEXT}>{commentForm.formState.errors.text.message}</p>
            )}
            <button type="submit" disabled={!commentForm.formState.isValid} className={`mt-1 ${PRIMARY_BTN}`}>
              Comment
            </button>
          </form>

          <ul className="mt-2 flex flex-col gap-2">
            {comments.map((c) => (
              <li key={c.id} className="group rounded-sm bg-white/50 px-2 py-1.5">
                <p className="whitespace-pre-wrap break-words text-sm">{c.text}</p>
                <div className="mt-0.5 flex items-center justify-between">
                  <span title={formatFullTime(c.createdAt)} className="text-[11px] text-ink-soft">
                    {formatRelativeTime(c.createdAt)}
                  </span>
                  <button
                    type="button"
                    onClick={() => deleteComment(card.id, c.id)}
                    aria-label="Delete comment"
                    className="hidden font-display text-[10px] uppercase text-rust hover:underline group-hover:block"
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* ===== Activity */}
        {activity.length > 0 && (
          <div className="mt-4">
            <p className={SECTION_TITLE}>Activity</p>
            <ul className="flex flex-col gap-1">
              {visibleActivity.map((a) => (
                <li key={a.id} className="flex items-baseline justify-between gap-3 text-xs">
                  <span className="text-ink">{a.text}</span>
                  <span title={formatFullTime(a.createdAt)} className="shrink-0 text-ink-soft">
                    {formatRelativeTime(a.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
            {activity.length > 5 && (
              <button
                type="button"
                onClick={() => setShowAllActivity((prev) => !prev)}
                className="mt-1 font-display text-[11px] uppercase text-ink-soft hover:underline"
              >
                {showAllActivity ? "Show less" : `Show all (${activity.length})`}
              </button>
            )}
          </div>
        )}

        <div className="mt-5 flex items-center gap-4">
          <button
            type="button"
            onClick={() => {
              archiveCard(card.id);
              onClose();
            }}
            className="rounded-sm bg-surface-2 px-2 py-1 font-display text-xs font-bold uppercase tracking-wide text-ink-soft hover:bg-line/20"
          >
            Archive
          </button>
          <button
            type="button"
            onClick={() => {
              duplicateCard(card.id);
              onClose();
            }}
            className="rounded-sm bg-surface-2 px-2 py-1 font-display text-xs font-bold uppercase tracking-wide text-ink-soft hover:bg-line/20"
          >
            Duplicate
          </button>
          <button
            type="button"
            onClick={requestDelete}
            className="font-display text-xs font-bold uppercase tracking-wide text-rust hover:underline"
          >
            Delete card
          </button>
        </div>
      </div>
    </div>
  );
}
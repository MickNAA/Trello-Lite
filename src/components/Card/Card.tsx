import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { Card as CardType, Label } from "../../types";
import { LabelPill } from "../ui/LabelPill";
import { ProgressBar } from "../ui/ProgressBar";
import { COLOR_BG } from "../../utils/colors";
import { formatDueLabel, getDueStatus, type DueStatus } from "../../utils/due";

interface CardProps {
  card: CardType;
  labels: Label[];
  onOpen: () => void;
  selected?: boolean;
  onToggleSelect?: () => void;
}

const DUE_STYLE: Record<DueStatus, string> = {
  overdue: "bg-rust text-surface",
  soon: "bg-accent text-ink",
  later: "bg-surface-2 text-ink-soft",
};

const DUE_TITLE: Record<DueStatus, string> = {
  overdue: "Overdue",
  soon: "Due soon",
  later: "Due date",
};

const BADGE_BASE =
  "inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 font-display text-[10px] font-bold tracking-wide";

export function Card({ card, labels, onOpen, selected = false, onToggleSelect }: CardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: card.id,
    data: { type: "card", cardId: card.id, listId: card.listId },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const due = card.dueDate ? { label: formatDueLabel(card.dueDate), status: getDueStatus(card.dueDate) } : null;
  const checklist = card.checklist ?? [];
  const doneCount = checklist.filter((item) => item.done).length;
  const allDone = checklist.length > 0 && doneCount === checklist.length;
  const commentCount = card.comments?.length ?? 0;
  const hasBadges = due !== null || checklist.length > 0 || commentCount > 0;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={(e) => {
        if (onToggleSelect && (e.shiftKey || e.ctrlKey || e.metaKey)) onToggleSelect();
        else onOpen();
      }}
      aria-selected={onToggleSelect ? selected : undefined}
      className={`index-card group cursor-grab px-3 pb-3 pt-2 text-ink shadow-[0_1px_2px_rgba(0,0,0,0.25)] transition-shadow hover:shadow-[0_3px_8px_rgba(0,0,0,0.3)] active:cursor-grabbing ${
        isDragging ? "opacity-40" : ""
      } ${selected ? "outline outline-2 -outline-offset-2 outline-accent" : ""}`}
    >
      {onToggleSelect && (
        <button
          onClick={(e) => {
            e.stopPropagation(); // ไม่ให้คลิกทะลุไปเปิดการ์ด
            onToggleSelect();
          }}
          aria-label={selected ? `Deselect ${card.title}` : `Select ${card.title}`}
          className={`absolute right-1.5 top-2 z-10 flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ring-1 transition-opacity ${
            selected
              ? "bg-accent text-ink ring-accent"
              : "bg-surface/90 text-transparent opacity-0 ring-ink-soft/40 group-hover:opacity-100 hover:text-ink-soft"
          }`}
        >
          ✓
        </button>
      )}
      {card.cover && <div aria-hidden className={`-mx-3 -mt-2 mb-2 h-7 ${COLOR_BG[card.cover]}`} />}
      {labels.length > 0 && (
        <div className="mb-1.5 flex flex-wrap gap-1">
          {labels.map((l) => (
            <LabelPill key={l.id} label={l} />
          ))}
        </div>
      )}
      <p className="text-sm font-medium leading-snug">{card.title}</p>

      {hasBadges && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {due && (
            <span className={`${BADGE_BASE} uppercase ${DUE_STYLE[due.status]}`} title={DUE_TITLE[due.status]}>
              {due.status === "overdue" ? "! " : ""}
              {due.label}
            </span>
          )}
          {checklist.length > 0 && (
            <span className={`${BADGE_BASE} ${allDone ? "bg-pine text-surface" : "bg-surface-2 text-ink-soft"}`}>
              ✓ {doneCount}/{checklist.length}
            </span>
          )}
          {commentCount > 0 && (
            <span className={`${BADGE_BASE} bg-surface-2 text-ink-soft`} aria-label={`${commentCount} comments`}>
              💬 {commentCount}
            </span>
          )}
        </div>
      )}

      {checklist.length > 0 && (
        <div className="mt-2">
          <ProgressBar done={doneCount} total={checklist.length} heightClass="h-1" />
        </div>
      )}
    </div>
  );
}
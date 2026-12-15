import { useEffect, useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { CardSort, List as ListType } from "../../types";
import { getDueStatus } from "../../utils/due";
import { cardTitleSchema, fieldError, listTitleSchema, wipLimitInputSchema } from "../../schemas";
import { useShallow } from "zustand/react/shallow";
import { useBoardStore } from "../../store/boardStore";
import { useConfirm } from "../../hooks/useConfirm";
import { useToast } from "../../hooks/useToast";
import { Card } from "../Card/Card";
import { InlineEditable } from "../ui/InlineEditable";

interface ListProps {
  list: ListType;
  onOpenCard: (cardId: string) => void;
  searchQuery?: string;
  labelFilter?: string[];
  overdueOnly?: boolean;
  addCardRequest?: AddCardRequest | null;
  selectedIds?: string[];
  onToggleSelect?: (cardId: string) => void;
}

export interface AddCardRequest {
  listId: string;
  nonce: number;
}

const SORT_OPTIONS: { value: CardSort; label: string }[] = [
  { value: "dueDate", label: "Due date" },
  { value: "title", label: "Name (A–Z)" },
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
];

export function List({
  list,
  onOpenCard,
  searchQuery = "",
  labelFilter = [],
  overdueOnly = false,
  addCardRequest = null,
  selectedIds = [],
  onToggleSelect,
}: ListProps) {
  const cards = useBoardStore(useShallow((state) => state.getCards(list.id)));
  const labels = useBoardStore(useShallow((state) => state.getLabels()));
  const addCard = useBoardStore((state) => state.addCard);
  const renameList = useBoardStore((state) => state.renameList);
  const updateList = useBoardStore((state) => state.updateList);
  const deleteList = useBoardStore((state) => state.deleteList);
  const sortCards = useBoardStore((state) => state.sortCards);
  const undoDelete = useBoardStore((state) => state.undoDelete);
  const confirm = useConfirm();
  const toast = useToast();
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const [editingWip, setEditingWip] = useState(false);
  const [wipDraft, setWipDraft] = useState("");

  useEffect(() => {
    if (addCardRequest?.listId !== list.id) return;
    updateList(list.id, { collapsed: false });
    setAdding(true);
  }, [addCardRequest, list.id, updateList]);

  const selecting = selectedIds.length > 0;

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: list.id,
    data: { type: "list", listId: list.id },
  });

  const style = { transform: CSS.Transform.toString(transform), transition };

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredCards = cards.filter((card) => {
    const matchesText = !normalizedQuery || card.title.toLowerCase().includes(normalizedQuery);
    const matchesLabel =
      labelFilter.length === 0 || card.labelIds.some((id) => labelFilter.includes(id));
    const matchesDue = !overdueOnly || (card.dueDate !== undefined && getDueStatus(card.dueDate) === "overdue");
    return matchesText && matchesLabel && matchesDue;
  });

  const limit = list.wipLimit;
  const overLimit = limit !== undefined && cards.length > limit;
  const atLimit = limit !== undefined && cards.length >= limit;
  const countLabel = limit !== undefined ? `${cards.length}/${limit}` : String(cards.length);

  const parsedWip = wipLimitInputSchema.safeParse(wipDraft);
  const wipError = parsedWip.success ? null : parsedWip.error.issues[0].message;

  function openWipEditor() {
    setWipDraft(limit !== undefined ? String(limit) : "");
    setEditingWip(true);
  }

  function saveWip() {
    if (!parsedWip.success) return;
    updateList(list.id, { wipLimit: parsedWip.data });
    setEditingWip(false);
  }

  const parsedCardTitle = cardTitleSchema.safeParse(draft);
  const cardTitleError = fieldError(cardTitleSchema, draft);

  async function requestDeleteList() {
    const total = list.cardIds.length;
    if (total > 0) {
      const ok = await confirm({
        title: `Delete list "${list.title}"?`,
        message: `${total} card${total === 1 ? "" : "s"} in this list (including archived ones) will be deleted too.`,
        confirmLabel: "Delete list",
        danger: true,
      });
      if (!ok) return;
    }
    const recordId = deleteList(list.id);
    if (recordId) {
      toast.show({
        message: `Deleted list "${list.title}"`,
        action: { label: "Undo", onClick: () => undoDelete(recordId) },
      });
    }
  }

  function submitNewCard() {
    if (!parsedCardTitle.success) return;
    addCard(list.id, parsedCardTitle.data);
    setDraft("");
    setAdding(false);
    const count = cards.length + 1;
    if (limit !== undefined && count > limit) {
      toast.error(`"${list.title}" is over its WIP limit (${count}/${limit})`);
    }
  }

  const countBadge = (
    <span
      title={limit !== undefined ? `WIP limit: ${limit}` : undefined}
      className={`rounded-sm px-1.5 font-display text-[10px] font-bold ${
        overLimit ? "bg-rust text-surface" : atLimit ? "bg-accent text-ink" : "text-surface/40"
      }`}
    >
      {countLabel}
    </span>
  );

  if (list.collapsed) {
    return (
      <div
        ref={setNodeRef}
        style={style}
        className={`flex w-10 shrink-0 flex-col items-center gap-2 self-stretch rounded-md bg-bg-soft/80 py-2 ring-1 ${
          overLimit ? "ring-rust" : "ring-line/50"
        } ${isDragging ? "opacity-40" : ""}`}
      >
        <button
          onClick={() => updateList(list.id, { collapsed: false })}
          aria-label={`Expand list ${list.title}`}
          aria-expanded={false}
          className="rounded-sm px-1 text-xs text-surface/50 hover:bg-line hover:text-surface"
        >
          »
        </button>
        {countBadge}
        <div
          {...attributes}
          {...listeners}
          className="flex-1 cursor-grab font-display text-xs font-bold uppercase tracking-wide text-surface [writing-mode:vertical-rl] active:cursor-grabbing"
        >
          {list.title}
        </div>
      </div>
    );
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex w-72 shrink-0 flex-col rounded-md bg-bg-soft/80 ring-1 ${
        overLimit ? "ring-2 ring-rust" : "ring-line/50"
      } ${isDragging ? "opacity-40" : ""}`}
    >
      <div className="flex items-center justify-between gap-2 px-3 pb-1 pt-3">
        <div {...attributes} {...listeners} className="min-w-0 flex-1 cursor-grab active:cursor-grabbing">
          <InlineEditable
            value={list.title}
            onSave={(v) => renameList(list.id, v)}
            schema={listTitleSchema}
            label="Rename list"
            className="font-display text-xs font-bold uppercase tracking-wide text-surface"
          />
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            onClick={() => (editingWip ? setEditingWip(false) : openWipEditor())}
            aria-label={`Set WIP limit for ${list.title}`}
            aria-expanded={editingWip}
            className="rounded-sm hover:ring-1 hover:ring-line"
          >
            {countBadge}
          </button>
          <button
            onClick={() => updateList(list.id, { collapsed: true })}
            aria-label={`Collapse list ${list.title}`}
            aria-expanded={true}
            className="rounded-sm px-1 text-xs text-surface/40 hover:bg-line hover:text-surface"
          >
            «
          </button>
          <button
            onClick={requestDeleteList}
          aria-label={`Delete list ${list.title}`}
          className="rounded-sm px-1 text-xs text-surface/40 hover:bg-line hover:text-surface"
        >
            ✕
          </button>
        </div>
      </div>

      {editingWip && (
        <div className="mx-2 mb-1 rounded-sm bg-bg px-2 py-2 ring-1 ring-line/50">
          <label className="flex items-center gap-2 font-display text-[10px] uppercase tracking-wide text-surface/60">
            WIP limit
            <input
              autoFocus
              type="number"
              min={1}
              max={99}
              value={wipDraft}
              onChange={(e) => setWipDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") saveWip();
                if (e.key === "Escape") setEditingWip(false);
              }}
              placeholder="None"
              className="w-16 rounded-sm border border-line/40 bg-bg-soft px-2 py-0.5 text-sm text-surface outline-none focus:border-accent"
            />
          </label>
          {wipError && <p className="mt-1 text-[11px] text-rust">{wipError}</p>}
          <div className="mt-2 flex gap-2">
            <button
              onClick={saveWip}
              disabled={!parsedWip.success}
              className="rounded-sm bg-accent px-2 py-1 font-display text-[11px] font-bold uppercase text-ink disabled:opacity-40"
            >
              Save
            </button>
            {limit !== undefined && (
              <button
                onClick={() => {
                  updateList(list.id, { wipLimit: undefined });
                  setEditingWip(false);
                }}
                className="font-display text-[11px] uppercase text-rust hover:underline"
              >
                Remove
              </button>
            )}
            <button
              onClick={() => setEditingWip(false)}
              className="font-display text-[11px] uppercase text-surface/50 hover:text-surface"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {cards.length > 1 && (
        <div className="px-3">
          <select
            value=""
            onChange={(e) => {
              if (e.target.value) sortCards(list.id, e.target.value as CardSort);
            }}
            aria-label={`Sort cards in ${list.title}`}
            className="cursor-pointer bg-transparent font-display text-[10px] uppercase tracking-wide text-surface/40 outline-none hover:text-surface"
          >
            <option value="" disabled>
              Sort by…
            </option>
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value} className="bg-bg text-surface">
                {o.label}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="flex flex-col gap-2 overflow-y-auto px-2 py-2" style={{ maxHeight: "calc(100vh - 220px)" }}>
        <SortableContext items={filteredCards.map((c) => c.id)} strategy={verticalListSortingStrategy}>
          {filteredCards.map((card) => (
            <Card
              key={card.id}
              card={card}
              labels={labels.filter((l) => card.labelIds.includes(l.id))}
              onOpen={() => (selecting && onToggleSelect ? onToggleSelect(card.id) : onOpenCard(card.id))}
              selected={selectedIds.includes(card.id)}
              onToggleSelect={onToggleSelect ? () => onToggleSelect(card.id) : undefined}
            />
          ))}
        </SortableContext>
        {filteredCards.length === 0 && !adding && (
          <p className="px-1 py-2 text-xs italic text-surface/30">
            {cards.length === 0 ? "No cards yet — pin one below." : "No cards match your filter."}
          </p>
        )}
      </div>

      <div className="px-2 pb-3">
        {adding ? (
          <div className="index-card px-2 py-2">
            <textarea
              autoFocus
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  submitNewCard();
                }
                if (e.key === "Escape") {
                  setAdding(false);
                  setDraft("");
                }
              }}
              placeholder="Card title…"
              rows={2}
              className="w-full resize-none bg-transparent text-sm text-ink outline-none"
            />
            {cardTitleError && <p className="text-[11px] text-rust">{cardTitleError}</p>}
            <div className="mt-1 flex gap-2">
              <button
                onClick={submitNewCard}
                disabled={!parsedCardTitle.success}
                className="rounded-sm bg-accent px-2 py-1 font-display text-[11px] font-bold uppercase text-ink"
              >
                Add
              </button>
              <button
                onClick={() => {
                  setAdding(false);
                  setDraft("");
                }}
                className="font-display text-[11px] uppercase text-ink-soft"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button
            onClick={() => setAdding(true)}
            className="w-full rounded-sm px-2 py-1.5 text-left font-display text-xs text-surface/50 hover:bg-line/60 hover:text-surface"
          >
            + Add a card
          </button>
        )}
      </div>
    </div>
  );
}
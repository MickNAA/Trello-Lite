import type { z } from "zod";
import { boardSchema, cardSchema, labelSchema, listSchema } from "../schemas";
import type { BoardState } from "../types";

export interface SanitizeResult {
  state: BoardState | null;
  issues: string[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function keepValid<T extends { id: string }>(
  raw: unknown,
  schema: z.ZodType<T>,
  kind: string,
  issues: string[]
): Record<string, T> {
  const result: Record<string, T> = {};
  if (raw === undefined) return result;
  if (!isRecord(raw)) {
    issues.push(`${kind}: expected an object, reset to empty`);
    return result;
  }
  let dropped = 0;
  for (const [key, value] of Object.entries(raw)) {
    const parsed = schema.safeParse(value);
    if (parsed.success && parsed.data.id === key) result[key] = parsed.data;
    else dropped++;
  }
  if (dropped > 0) issues.push(`Dropped ${dropped} invalid ${kind}`);
  return result;
}

function repairIds(ids: unknown, exists: (id: string) => boolean, shouldContain: string[]) {
  const list = Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string") : [];
  const seen = new Set<string>();
  const kept: string[] = [];
  for (const id of list) {
    if (exists(id) && !seen.has(id)) {
      seen.add(id);
      kept.push(id);
    }
  }
  for (const id of shouldContain) if (!seen.has(id)) kept.push(id);
  const changed = kept.length !== list.length || kept.some((id, i) => id !== list[i]);
  return { ids: kept, changed };
}

// ตรวจข้อมูลจาก localStorage ด้วย Zod แล้วซ่อม id ที่อ้างถึงของที่ไม่มีอยู่
export function sanitizeState(raw: unknown): SanitizeResult {
  const issues: string[] = [];
  if (raw === undefined || raw === null) return { state: null, issues };
  if (!isRecord(raw)) return { state: null, issues: ["Saved data is not an object, started fresh"] };

  const boards = keepValid(raw.boards, boardSchema, "boards", issues);
  const lists = keepValid(raw.lists, listSchema, "lists", issues);
  const cards = keepValid(raw.cards, cardSchema, "cards", issues);
  const labels = keepValid(raw.labels, labelSchema, "labels", issues);

  let orphanLists = 0;
  for (const list of Object.values(lists)) {
    if (!boards[list.boardId]) {
      delete lists[list.id];
      orphanLists++;
    }
  }
  let orphanCards = 0;
  for (const card of Object.values(cards)) {
    if (!lists[card.listId]) {
      delete cards[card.id];
      orphanCards++;
    }
  }
  if (orphanLists) issues.push(`Removed ${orphanLists} lists without a board`);
  if (orphanCards) issues.push(`Removed ${orphanCards} cards without a list`);

  let fixedRefs = 0;
  for (const board of Object.values(boards)) {
    const owned = Object.values(lists).filter((l) => l.boardId === board.id).map((l) => l.id);
    const { ids, changed } = repairIds(board.listIds, (id) => lists[id]?.boardId === board.id, owned);
    if (changed) {
      boards[board.id] = { ...board, listIds: ids };
      fixedRefs++;
    }
  }
  for (const list of Object.values(lists)) {
    const owned = Object.values(cards).filter((c) => c.listId === list.id).map((c) => c.id);
    const { ids, changed } = repairIds(list.cardIds, (id) => cards[id]?.listId === list.id, owned);
    if (changed) {
      lists[list.id] = { ...list, cardIds: ids };
      fixedRefs++;
    }
  }
  for (const card of Object.values(cards)) {
    const { ids, changed } = repairIds(card.labelIds, (id) => Boolean(labels[id]), []);
    if (changed) {
      cards[card.id] = { ...card, labelIds: ids };
      fixedRefs++;
    }
  }
  const order = repairIds(raw.boardOrder, (id) => Boolean(boards[id]), Object.keys(boards));
  if (order.changed) fixedRefs++;
  if (fixedRefs) issues.push(`Fixed ${fixedRefs} broken references`);

  return { state: { boards, lists, cards, labels, boardOrder: order.ids }, issues };
}

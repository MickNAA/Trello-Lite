import { nanoid } from "nanoid";
import type { BoardState, BoardTheme, Card, CardSort, LabelColor, List } from "../types";
import { insertAt, reorder } from "../utils/reorder";

const MAX_ACTIVITY = 50;

function withActivity(card: Card, text: string): Card {
  const entry = { id: nanoid(), text, createdAt: Date.now() };
  const activity = [...(card.activity ?? []), entry].slice(-MAX_ACTIVITY);
  return { ...card, activity };
}

export type DeletedRecord =
  | { id: string; kind: "card"; card: Card; index: number; deletedAt: number }
  | { id: string; kind: "cards"; items: { card: Card; index: number }[]; deletedAt: number }
  | { id: string; kind: "list"; list: List; cards: Card[]; index: number; deletedAt: number };

export function snapshotCards(state: BoardState, cardIds: string[]): { card: Card; index: number }[] {
  return cardIds.flatMap((id) => {
    const card = state.cards[id];
    if (!card) return [];
    const index = state.lists[card.listId]?.cardIds.indexOf(id) ?? -1;
    return [{ card, index: Math.max(index, 0) }];
  });
}

export function snapshotList(state: BoardState, listId: string) {
  const list = state.lists[listId];
  if (!list) return null;
  const index = state.boards[list.boardId]?.listIds.indexOf(listId) ?? -1;
  // รวมการ์ดที่ archive ด้วย เพราะ DELETE_LIST ลบทุก id ใน cardIds
  const cards = list.cardIds.map((id) => state.cards[id]).filter(Boolean);
  return { list, cards, index: Math.max(index, 0) };
}

export function undoMessage(record: DeletedRecord): string {
  if (record.kind === "card") return `Restored "${record.card.title}"`;
  if (record.kind === "list") return `Restored list "${record.list.title}"`;
  const n = record.items.length;
  return `Restored ${n} card${n === 1 ? "" : "s"}`;
}

export type ListPatch = { wipLimit?: number | undefined; collapsed?: boolean };

export type BoardAction =
  | { type: "ADD_BOARD"; title: string }
  | { type: "RENAME_BOARD"; boardId: string; title: string }
  | { type: "UPDATE_BOARD"; boardId: string; patch: { description?: string; theme?: BoardTheme } }
  | { type: "DELETE_BOARD"; boardId: string }
  | { type: "ADD_LIST"; boardId: string; title: string }
  | { type: "RENAME_LIST"; listId: string; title: string }
  | { type: "UPDATE_LIST"; listId: string; patch: ListPatch }
  | { type: "DELETE_LIST"; listId: string }
  | { type: "REORDER_LISTS"; boardId: string; startIndex: number; endIndex: number }
  | { type: "ADD_CARD"; listId: string; title: string }
  | { type: "UPDATE_CARD"; cardId: string; patch: Partial<{ title: string; description: string; dueDate: string | undefined }> }
  | { type: "DELETE_CARD"; cardId: string }
  | { type: "REORDER_CARDS"; listId: string; startIndex: number; endIndex: number }
  | { type: "MOVE_CARD"; cardId: string; fromListId: string; toListId: string; toIndex: number }
  | { type: "ADD_LABEL"; name: string; color: LabelColor }
  | { type: "TOGGLE_CARD_LABEL"; cardId: string; labelId: string }
  | { type: "ADD_CHECKLIST_ITEM"; cardId: string; text: string }
  | { type: "TOGGLE_CHECKLIST_ITEM"; cardId: string; itemId: string }
  | { type: "DELETE_CHECKLIST_ITEM"; cardId: string; itemId: string }
  | { type: "ADD_COMMENT"; cardId: string; text: string }
  | { type: "DELETE_COMMENT"; cardId: string; commentId: string }
  | { type: "ARCHIVE_CARD"; cardId: string }
  | { type: "RESTORE_CARD"; cardId: string }
  | { type: "DUPLICATE_CARD"; cardId: string }
  | { type: "SET_CARD_COVER"; cardId: string; cover: LabelColor | undefined }
  | { type: "SORT_CARDS"; listId: string; by: CardSort }
  | { type: "BULK_MOVE_CARDS"; cardIds: string[]; toListId: string }
  | { type: "BULK_DELETE_CARDS"; cardIds: string[] }
  | { type: "RESTORE_DELETED"; record: DeletedRecord };

const CARD_COMPARATORS: Record<CardSort, (a: Card, b: Card) => number> = {
  dueDate: (a, b) => {
    if (!a.dueDate && !b.dueDate) return 0;
    if (!a.dueDate) return 1;
    if (!b.dueDate) return -1;
    return a.dueDate.slice(0, 10).localeCompare(b.dueDate.slice(0, 10));
  },
  title: (a, b) => a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: "base" }),
  newest: (a, b) => b.createdAt - a.createdAt,
  oldest: (a, b) => a.createdAt - b.createdAt,
};

export function boardReducer(state: BoardState, action: BoardAction): BoardState {
  switch (action.type) {
    case "ADD_BOARD": {
      const id = nanoid();
      return {
        ...state,
        boardOrder: [...state.boardOrder, id],
        boards: {
          ...state.boards,
          [id]: { id, title: action.title, listIds: [], createdAt: Date.now() },
        },
      };
    }

    case "RENAME_BOARD": {
      const board = state.boards[action.boardId];
      if (!board) return state;
      return {
        ...state,
        boards: { ...state.boards, [board.id]: { ...board, title: action.title } },
      };
    }

    case "UPDATE_BOARD": {
      const board = state.boards[action.boardId];
      if (!board) return state;
      const updated = { ...board, ...action.patch };
      if (updated.description === "") delete updated.description;
      return { ...state, boards: { ...state.boards, [board.id]: updated } };
    }

    case "DELETE_BOARD": {
      const board = state.boards[action.boardId];
      if (!board) return state;
      const { [action.boardId]: _removed, ...remainingBoards } = state.boards;
      const lists = { ...state.lists };
      const cards = { ...state.cards };
      for (const listId of board.listIds) {
        const list = lists[listId];
        if (list) {
          for (const cardId of list.cardIds) delete cards[cardId];
          delete lists[listId];
        }
      }
      return {
        ...state,
        boards: remainingBoards,
        lists,
        cards,
        boardOrder: state.boardOrder.filter((id) => id !== action.boardId),
      };
    }

    case "ADD_LIST": {
      const board = state.boards[action.boardId];
      if (!board) return state;
      const id = nanoid();
      return {
        ...state,
        lists: { ...state.lists, [id]: { id, boardId: board.id, title: action.title, cardIds: [] } },
        boards: { ...state.boards, [board.id]: { ...board, listIds: [...board.listIds, id] } },
      };
    }

    case "RENAME_LIST": {
      const list = state.lists[action.listId];
      if (!list) return state;
      return { ...state, lists: { ...state.lists, [list.id]: { ...list, title: action.title } } };
    }

    case "UPDATE_LIST": {
      const list = state.lists[action.listId];
      if (!list) return state;
      const updated = { ...list, ...action.patch };
      if (updated.wipLimit === undefined) delete updated.wipLimit;
      if (!updated.collapsed) delete updated.collapsed;
      if (updated.wipLimit === list.wipLimit && updated.collapsed === list.collapsed) return state;
      return { ...state, lists: { ...state.lists, [list.id]: updated } };
    }

    case "DELETE_LIST": {
      const list = state.lists[action.listId];
      if (!list) return state;
      const board = state.boards[list.boardId];
      const cards = { ...state.cards };
      for (const cardId of list.cardIds) delete cards[cardId];
      const { [action.listId]: _removed, ...remainingLists } = state.lists;
      return {
        ...state,
        lists: remainingLists,
        cards,
        boards: board
          ? { ...state.boards, [board.id]: { ...board, listIds: board.listIds.filter((id) => id !== action.listId) } }
          : state.boards,
      };
    }

    case "REORDER_LISTS": {
      const board = state.boards[action.boardId];
      if (!board) return state;
      const listIds = reorder(board.listIds, action.startIndex, action.endIndex);
      return { ...state, boards: { ...state.boards, [board.id]: { ...board, listIds } } };
    }

    case "ADD_CARD": {
      const list = state.lists[action.listId];
      if (!list) return state;
      const id = nanoid();
      const newCard = withActivity(
        { id, listId: list.id, title: action.title, labelIds: [], createdAt: Date.now() },
        `Created in "${list.title}"`
      );
      return {
        ...state,
        cards: { ...state.cards, [id]: newCard },
        lists: { ...state.lists, [list.id]: { ...list, cardIds: [...list.cardIds, id] } },
      };
    }

    case "UPDATE_CARD": {
      const card = state.cards[action.cardId];
      if (!card) return state;
      let updated: Card = { ...card, ...action.patch };

      if (action.patch.title !== undefined && action.patch.title !== card.title) {
        updated = withActivity(updated, `Renamed to "${action.patch.title}"`);
      }
      if ("dueDate" in action.patch && action.patch.dueDate !== card.dueDate) {
        updated = withActivity(
          updated,
          action.patch.dueDate ? `Set due date to ${action.patch.dueDate.slice(0, 10)}` : "Removed due date"
        );
      }
      if (action.patch.description !== undefined && action.patch.description !== (card.description ?? "")) {
        updated = withActivity(updated, "Edited description");
      }

      return { ...state, cards: { ...state.cards, [card.id]: updated } };
    }

    case "DELETE_CARD": {
      const card = state.cards[action.cardId];
      if (!card) return state;
      const list = state.lists[card.listId];
      const { [action.cardId]: _removed, ...remainingCards } = state.cards;
      return {
        ...state,
        cards: remainingCards,
        lists: list
          ? { ...state.lists, [list.id]: { ...list, cardIds: list.cardIds.filter((id) => id !== action.cardId) } }
          : state.lists,
      };
    }

    case "REORDER_CARDS": {
      const list = state.lists[action.listId];
      if (!list) return state;
      const cardIds = reorder(list.cardIds, action.startIndex, action.endIndex);
      return { ...state, lists: { ...state.lists, [list.id]: { ...list, cardIds } } };
    }

    case "MOVE_CARD": {
      const fromList = state.lists[action.fromListId];
      const toList = state.lists[action.toListId];
      const card = state.cards[action.cardId];
      if (!fromList || !toList || !card) return state;

      const fromCardIds = fromList.cardIds.filter((id) => id !== action.cardId);
      const toCardIds =
        action.fromListId === action.toListId
          ? insertAt(fromCardIds, action.cardId, action.toIndex)
          : insertAt(toList.cardIds, action.cardId, action.toIndex);

      const moved = { ...card, listId: toList.id };
      const nextCard =
        action.fromListId === action.toListId
          ? moved
          : withActivity(moved, `Moved from "${fromList.title}" to "${toList.title}"`);

      return {
        ...state,
        cards: { ...state.cards, [card.id]: nextCard },
        lists: {
          ...state.lists,
          [fromList.id]: { ...fromList, cardIds: action.fromListId === action.toListId ? toCardIds : fromCardIds },
          [toList.id]: { ...toList, cardIds: toCardIds },
        },
      };
    }

    case "ADD_LABEL": {
      const id = nanoid();
      return { ...state, labels: { ...state.labels, [id]: { id, name: action.name, color: action.color } } };
    }

    case "TOGGLE_CARD_LABEL": {
      const card = state.cards[action.cardId];
      if (!card) return state;
      const has = card.labelIds.includes(action.labelId);
      const labelIds = has ? card.labelIds.filter((id) => id !== action.labelId) : [...card.labelIds, action.labelId];
      const labelName = state.labels[action.labelId]?.name ?? "label";
      const updated = withActivity({ ...card, labelIds }, `${has ? "Removed" : "Added"} label "${labelName}"`);
      return { ...state, cards: { ...state.cards, [card.id]: updated } };
    }

    case "ADD_CHECKLIST_ITEM": {
      const card = state.cards[action.cardId];
      if (!card) return state;
      const item = { id: nanoid(), text: action.text, done: false };
      const checklist = [...(card.checklist ?? []), item];
      const updated = withActivity({ ...card, checklist }, `Added checklist item "${action.text}"`);
      return { ...state, cards: { ...state.cards, [card.id]: updated } };
    }

    case "TOGGLE_CHECKLIST_ITEM": {
      const card = state.cards[action.cardId];
      if (!card) return state;
      const target = (card.checklist ?? []).find((item) => item.id === action.itemId);
      if (!target) return state;
      const checklist = (card.checklist ?? []).map((item) =>
        item.id === action.itemId ? { ...item, done: !item.done } : item
      );
      const updated = withActivity(
        { ...card, checklist },
        target.done ? `Marked "${target.text}" as not done` : `Completed "${target.text}"`
      );
      return { ...state, cards: { ...state.cards, [card.id]: updated } };
    }

    case "DELETE_CHECKLIST_ITEM": {
      const card = state.cards[action.cardId];
      if (!card) return state;
      const target = (card.checklist ?? []).find((item) => item.id === action.itemId);
      if (!target) return state;
      const checklist = (card.checklist ?? []).filter((item) => item.id !== action.itemId);
      const updated = withActivity({ ...card, checklist }, `Removed checklist item "${target.text}"`);
      return { ...state, cards: { ...state.cards, [card.id]: updated } };
    }

    case "ADD_COMMENT": {
      const card = state.cards[action.cardId];
      if (!card) return state;
      const comment = { id: nanoid(), text: action.text, createdAt: Date.now() };
      const comments = [...(card.comments ?? []), comment];
      const updated = withActivity({ ...card, comments }, "Added a comment");
      return { ...state, cards: { ...state.cards, [card.id]: updated } };
    }

    case "DELETE_COMMENT": {
      const card = state.cards[action.cardId];
      if (!card) return state;
      const comments = (card.comments ?? []).filter((c) => c.id !== action.commentId);
      const updated = withActivity({ ...card, comments }, "Deleted a comment");
      return { ...state, cards: { ...state.cards, [card.id]: updated } };
    }

    case "ARCHIVE_CARD": {
      const card = state.cards[action.cardId];
      if (!card || card.archivedAt) return state;
      // ไม่ลบ id ออกจาก cardIds: restore แล้วการ์ดกลับตำแหน่งเดิม
      const updated = withActivity({ ...card, archivedAt: Date.now() }, "Archived this card");
      return { ...state, cards: { ...state.cards, [card.id]: updated } };
    }

    case "RESTORE_CARD": {
      const card = state.cards[action.cardId];
      if (!card || !card.archivedAt) return state;
      const { archivedAt: _removed, ...rest } = card;
      const updated = withActivity(rest, "Restored this card");
      return { ...state, cards: { ...state.cards, [card.id]: updated } };
    }

    case "DUPLICATE_CARD": {
      const card = state.cards[action.cardId];
      if (!card) return state;
      const list = state.lists[card.listId];
      if (!list) return state;

      const id = nanoid();
      const copy = withActivity(
        {
          id,
          listId: card.listId,
          title: `${card.title} (copy)`,
          description: card.description,
          dueDate: card.dueDate,
          cover: card.cover,
          labelIds: [...card.labelIds],
          // id ใหม่ทุก item กัน key ชนกับใบต้นฉบับ
          checklist: card.checklist?.map((item) => ({ ...item, id: nanoid() })),
          createdAt: Date.now(),
        },
        `Copied from "${card.title}"`
      );

      const index = list.cardIds.indexOf(card.id);
      const cardIds = insertAt(list.cardIds, id, index + 1);

      return {
        ...state,
        cards: { ...state.cards, [id]: copy },
        lists: { ...state.lists, [list.id]: { ...list, cardIds } },
      };
    }

    case "SET_CARD_COVER": {
      const card = state.cards[action.cardId];
      if (!card || card.cover === action.cover) return state;
      const { cover: _old, ...rest } = card;
      const base = action.cover ? { ...rest, cover: action.cover } : rest;
      const updated = withActivity(base, action.cover ? `Set cover to ${action.cover}` : "Removed cover");
      return { ...state, cards: { ...state.cards, [card.id]: updated } };
    }

    case "SORT_CARDS": {
      const list = state.lists[action.listId];
      if (!list) return state;
      const compare = CARD_COMPARATORS[action.by];
      const cardIds = [...list.cardIds].sort((idA, idB) => {
        const a = state.cards[idA];
        const b = state.cards[idB];
        if (!a || !b) return 0;
        return compare(a, b);
      });
      return { ...state, lists: { ...state.lists, [list.id]: { ...list, cardIds } } };
    }

    case "BULK_MOVE_CARDS": {
      const toList = state.lists[action.toListId];
      if (!toList) return state;

      const lists = { ...state.lists };
      const cards = { ...state.cards };
      const movedIds: string[] = [];

      for (const cardId of action.cardIds) {
        const card = cards[cardId];
        if (!card || card.listId === toList.id) continue;
        const fromList = lists[card.listId];
        if (fromList) {
          lists[fromList.id] = { ...fromList, cardIds: fromList.cardIds.filter((id) => id !== cardId) };
        }
        cards[cardId] = withActivity(
          { ...card, listId: toList.id },
          `Moved from "${fromList?.title ?? "?"}" to "${toList.title}"`
        );
        movedIds.push(cardId);
      }

      if (movedIds.length === 0) return state;
      lists[toList.id] = { ...lists[toList.id], cardIds: [...lists[toList.id].cardIds, ...movedIds] };
      return { ...state, lists, cards };
    }

    case "BULK_DELETE_CARDS": {
      const toDelete = new Set(action.cardIds);
      const cards = { ...state.cards };
      const lists = { ...state.lists };
      const touchedLists = new Set<string>();

      for (const cardId of toDelete) {
        const card = cards[cardId];
        if (!card) continue;
        touchedLists.add(card.listId);
        delete cards[cardId];
      }
      for (const listId of touchedLists) {
        const list = lists[listId];
        if (list) lists[listId] = { ...list, cardIds: list.cardIds.filter((id) => !toDelete.has(id)) };
      }
      return { ...state, cards, lists };
    }

    case "RESTORE_DELETED": {
      const record = action.record;

      if (record.kind === "list") {
        const board = state.boards[record.list.boardId];
        if (!board || state.lists[record.list.id]) return state;
        const cards = { ...state.cards };
        for (const card of record.cards) cards[card.id] = card;
        const index = Math.min(record.index, board.listIds.length);
        return {
          ...state,
          cards,
          lists: { ...state.lists, [record.list.id]: record.list },
          boards: { ...state.boards, [board.id]: { ...board, listIds: insertAt(board.listIds, record.list.id, index) } },
        };
      }

      const items = record.kind === "card" ? [{ card: record.card, index: record.index }] : record.items;
      const cards = { ...state.cards };
      const lists = { ...state.lists };
      let restored = 0;
      for (const { card, index } of [...items].sort((a, b) => a.index - b.index)) {
        const list = lists[card.listId];
        if (!list || cards[card.id]) continue;
        cards[card.id] = withActivity(card, "Restored after delete");
        lists[list.id] = { ...list, cardIds: insertAt(list.cardIds, card.id, Math.min(index, list.cardIds.length)) };
        restored++;
      }
      return restored === 0 ? state : { ...state, cards, lists };
    }

    default:
      return state;
  }
}
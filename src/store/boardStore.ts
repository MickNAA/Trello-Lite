import { create } from "zustand";
import { persist } from "zustand/middleware";
import { nanoid } from "nanoid";
import {
  boardReducer,
  snapshotCards,
  snapshotList,
  type BoardAction,
  type DeletedRecord,
  type ListPatch,
} from "../context/boardReducer";
import { createSeedState } from "../utils/seed";
import { sanitizeState } from "./sanitizeState";
import type { BoardState, BoardTheme, CardSort, LabelColor } from "../types";

interface BoardStore extends BoardState {
  dispatch: (action: BoardAction) => void;

  undoStack: DeletedRecord[];
  loadIssues: string[];
  clearLoadIssues: () => void;
  undoDelete: (recordId: string) => DeletedRecord | null;
  undoLastDelete: () => DeletedRecord | null;

  getBoards: () => BoardState["boards"][string][];
  getBoard: (boardId: string) => BoardState["boards"][string] | undefined;
  getLists: (boardId: string) => BoardState["lists"][string][];
  getCards: (listId: string) => BoardState["cards"][string][];
  getLabels: () => BoardState["labels"][string][];
  getArchivedCards: (boardId: string) => BoardState["cards"][string][];

  addBoard: (title: string) => void;
  renameBoard: (boardId: string, title: string) => void;
  updateBoard: (boardId: string, patch: { description?: string; theme?: BoardTheme }) => void;
  deleteBoard: (boardId: string) => void;

  addList: (boardId: string, title: string) => void;
  renameList: (listId: string, title: string) => void;
  updateList: (listId: string, patch: ListPatch) => void;
  deleteList: (listId: string) => string | null;
  reorderLists: (boardId: string, startIndex: number, endIndex: number) => void;

  addCard: (listId: string, title: string) => void;
  updateCard: (cardId: string, patch: { title?: string; description?: string; dueDate?: string | undefined }) => void;
  deleteCard: (cardId: string) => string | null;
  reorderCards: (listId: string, startIndex: number, endIndex: number) => void;
  moveCard: (cardId: string, fromListId: string, toListId: string, toIndex: number) => void;

  addLabel: (name: string, color: LabelColor) => void;
  toggleCardLabel: (cardId: string, labelId: string) => void;

  addChecklistItem: (cardId: string, text: string) => void;
  toggleChecklistItem: (cardId: string, itemId: string) => void;
  deleteChecklistItem: (cardId: string, itemId: string) => void;

  addComment: (cardId: string, text: string) => void;
  deleteComment: (cardId: string, commentId: string) => void;

  archiveCard: (cardId: string) => void;
  restoreCard: (cardId: string) => void;

  duplicateCard: (cardId: string) => void;
  setCardCover: (cardId: string, cover: LabelColor | undefined) => void;

  sortCards: (listId: string, by: CardSort) => void;

  bulkMoveCards: (cardIds: string[], toListId: string) => void;
  bulkDeleteCards: (cardIds: string[]) => string | null;
}

const STORAGE_KEY = "trello-lite:state";
const BACKUP_KEY = "trello-lite:backup";
const MAX_UNDO = 20;

function migrateLegacyStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !("state" in parsed) && "boards" in parsed) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ state: parsed, version: 0 }));
    }
  } catch {
    // ignore corrupted storage
  }
}
migrateLegacyStorage();

export const useBoardStore = create<BoardStore>()(
  persist(
    (set, get) => {
      function pushUndo(record: DeletedRecord) {
        set((state) => ({ undoStack: [...state.undoStack, record].slice(-MAX_UNDO) }));
        return record.id;
      }

      return {
        ...createSeedState(),
        undoStack: [],
        loadIssues: [],
        clearLoadIssues: () => set({ loadIssues: [] }),

        undoDelete: (recordId) => {
          const record = get().undoStack.find((r) => r.id === recordId);
          if (!record) return null;
          const before = get().cards;
          const beforeLists = get().lists;
          get().dispatch({ type: "RESTORE_DELETED", record });
          set((state) => ({ undoStack: state.undoStack.filter((r) => r.id !== recordId) }));
          // reference ไม่เปลี่ยน = reducer คืนไม่ได้
          const restored = get().cards !== before || get().lists !== beforeLists;
          return restored ? record : null;
        },
        undoLastDelete: () => {
          const last = get().undoStack.at(-1);
          return last ? get().undoDelete(last.id) : null;
        },

        dispatch: (action) => {
          set((state) => boardReducer(state, action));
        },
        getBoards: () => {
          const state = get();
          return state.boardOrder.map((id) => state.boards[id]).filter(Boolean);
        },
        getBoard: (boardId) => get().boards[boardId],
        getLists: (boardId) => {
          const state = get();
          return (state.boards[boardId]?.listIds ?? []).map((id) => state.lists[id]).filter(Boolean);
        },
        getCards: (listId) => {
          const state = get();
          return (state.lists[listId]?.cardIds ?? [])
            .map((id) => state.cards[id])
            .filter((card) => card && !card.archivedAt);
        },
        getLabels: () => Object.values(get().labels),
        getArchivedCards: (boardId) => {
          const state = get();
          const listIds = state.boards[boardId]?.listIds ?? [];
          return listIds
            .flatMap((listId) => state.lists[listId]?.cardIds ?? [])
            .map((id) => state.cards[id])
            .filter((card) => card && card.archivedAt)
            .sort((a, b) => (b.archivedAt ?? 0) - (a.archivedAt ?? 0));
        },

        addBoard: (title) => get().dispatch({ type: "ADD_BOARD", title }),
        renameBoard: (boardId, title) => get().dispatch({ type: "RENAME_BOARD", boardId, title }),
        updateBoard: (boardId, patch) => get().dispatch({ type: "UPDATE_BOARD", boardId, patch }),
        deleteBoard: (boardId) => get().dispatch({ type: "DELETE_BOARD", boardId }),

        addList: (boardId, title) => get().dispatch({ type: "ADD_LIST", boardId, title }),
        renameList: (listId, title) => get().dispatch({ type: "RENAME_LIST", listId, title }),
        updateList: (listId, patch) => get().dispatch({ type: "UPDATE_LIST", listId, patch }),
        deleteList: (listId) => {
          const snap = snapshotList(get(), listId);
          if (!snap) return null;
          get().dispatch({ type: "DELETE_LIST", listId });
          return pushUndo({ id: nanoid(), kind: "list", ...snap, deletedAt: Date.now() });
        },
        reorderLists: (boardId, startIndex, endIndex) =>
          get().dispatch({ type: "REORDER_LISTS", boardId, startIndex, endIndex }),

        addCard: (listId, title) => get().dispatch({ type: "ADD_CARD", listId, title }),
        updateCard: (cardId, patch) => get().dispatch({ type: "UPDATE_CARD", cardId, patch }),
        deleteCard: (cardId) => {
          const [item] = snapshotCards(get(), [cardId]);
          if (!item) return null;
          get().dispatch({ type: "DELETE_CARD", cardId });
          return pushUndo({ id: nanoid(), kind: "card", card: item.card, index: item.index, deletedAt: Date.now() });
        },
        reorderCards: (listId, startIndex, endIndex) =>
          get().dispatch({ type: "REORDER_CARDS", listId, startIndex, endIndex }),
        moveCard: (cardId, fromListId, toListId, toIndex) =>
          get().dispatch({ type: "MOVE_CARD", cardId, fromListId, toListId, toIndex }),

        addLabel: (name, color) => get().dispatch({ type: "ADD_LABEL", name, color }),
        toggleCardLabel: (cardId, labelId) => get().dispatch({ type: "TOGGLE_CARD_LABEL", cardId, labelId }),

        addChecklistItem: (cardId, text) => get().dispatch({ type: "ADD_CHECKLIST_ITEM", cardId, text }),
        toggleChecklistItem: (cardId, itemId) => get().dispatch({ type: "TOGGLE_CHECKLIST_ITEM", cardId, itemId }),
        deleteChecklistItem: (cardId, itemId) => get().dispatch({ type: "DELETE_CHECKLIST_ITEM", cardId, itemId }),

        addComment: (cardId, text) => get().dispatch({ type: "ADD_COMMENT", cardId, text }),
        deleteComment: (cardId, commentId) => get().dispatch({ type: "DELETE_COMMENT", cardId, commentId }),

        archiveCard: (cardId) => get().dispatch({ type: "ARCHIVE_CARD", cardId }),
        restoreCard: (cardId) => get().dispatch({ type: "RESTORE_CARD", cardId }),

        duplicateCard: (cardId) => get().dispatch({ type: "DUPLICATE_CARD", cardId }),
        setCardCover: (cardId, cover) => get().dispatch({ type: "SET_CARD_COVER", cardId, cover }),

        sortCards: (listId, by) => get().dispatch({ type: "SORT_CARDS", listId, by }),

        bulkMoveCards: (cardIds, toListId) => get().dispatch({ type: "BULK_MOVE_CARDS", cardIds, toListId }),
        bulkDeleteCards: (cardIds) => {
          const items = snapshotCards(get(), cardIds);
          if (items.length === 0) return null;
          get().dispatch({ type: "BULK_DELETE_CARDS", cardIds });
          return pushUndo({ id: nanoid(), kind: "cards", items, deletedAt: Date.now() });
        },
      };
    },
    {
      name: STORAGE_KEY,
      // ไม่บันทึก undoStack / loadIssues
      partialize: (state): BoardState => ({
        boards: state.boards,
        lists: state.lists,
        cards: state.cards,
        labels: state.labels,
        boardOrder: state.boardOrder,
      }),
      merge: (persisted, current) => {
        const { state, issues } = sanitizeState(persisted);
        if (issues.length > 0) {
          try {
            localStorage.setItem(BACKUP_KEY, JSON.stringify({ savedAt: Date.now(), data: persisted }));
          } catch {
            // storage full: skip backup
          }
        }
        return state ? { ...current, ...state, loadIssues: issues } : { ...current, loadIssues: issues };
      },
    }
  )
);
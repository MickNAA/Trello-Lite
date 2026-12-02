// export type CardSort = "dueDate" | "title" | "newest" | "oldest";

// export type LabelColor = "mustard" | "rust" | "pine" | "slate" | "plum";

// export interface Label {
//   id: string;
//   name: string;
//   color: LabelColor;
// }

// export interface ChecklistItem {
//   id: string;
//   text: string;
//   done: boolean;
// }

// export interface CardComment {
//   id: string;
//   text: string;
//   createdAt: number;
// }

// export interface ActivityEntry {
//   id: string;
//   text: string;
//   createdAt: number;
// }

// export interface Card {
//   id: string;
//   listId: string;
//   title: string;
//   description?: string;
//   dueDate?: string;
//   labelIds: string[];
//   checklist?: ChecklistItem[];
//   comments?: CardComment[];
//   activity?: ActivityEntry[];
//   cover?: LabelColor;
//   archivedAt?: number;
//   createdAt: number;
// }

// export interface List {
//   id: string;
//   boardId: string;
//   title: string;
//   cardIds: string[];
// }

// export interface Board {
//   id: string;
//   title: string;
//   listIds: string[];
//   createdAt: number;
// }

// export interface BoardState {
//   boards: Record<string, Board>;
//   lists: Record<string, List>;
//   cards: Record<string, Card>;
//   labels: Record<string, Label>;
//   boardOrder: string[];
// }
import type { z } from "zod";
import type {
  activityEntrySchema,
  boardSchema,
  boardStateSchema,
  cardCommentSchema,
  cardSchema,
  cardSortSchema,
  checklistItemSchema,
  labelColorSchema,
  labelSchema,
  listSchema,
} from "../schemas";

// type ทั้งหมดได้มาจาก schema (single source of truth)
// แก้กฎหรือเพิ่มฟิลด์ที่ schemas/index.ts ที่เดียว type ตรงนี้เปลี่ยนตามเอง
export type CardSort = z.infer<typeof cardSortSchema>;
export type LabelColor = z.infer<typeof labelColorSchema>;
export type Label = z.infer<typeof labelSchema>;
export type ChecklistItem = z.infer<typeof checklistItemSchema>;
export type CardComment = z.infer<typeof cardCommentSchema>;
export type ActivityEntry = z.infer<typeof activityEntrySchema>;
export type Card = z.infer<typeof cardSchema>;
export type List = z.infer<typeof listSchema>;
export type Board = z.infer<typeof boardSchema>;
export type BoardState = z.infer<typeof boardStateSchema>;
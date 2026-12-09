import type { z } from "zod";
import type {
  activityEntrySchema,
  boardSchema,
  boardStateSchema,
  boardThemeSchema,
  cardCommentSchema,
  cardSchema,
  cardSortSchema,
  checklistItemSchema,
  labelColorSchema,
  labelSchema,
  listSchema,
} from "../schemas";

export type CardSort = z.infer<typeof cardSortSchema>;
export type LabelColor = z.infer<typeof labelColorSchema>;
export type BoardTheme = z.infer<typeof boardThemeSchema>;
export type Label = z.infer<typeof labelSchema>;
export type ChecklistItem = z.infer<typeof checklistItemSchema>;
export type CardComment = z.infer<typeof cardCommentSchema>;
export type ActivityEntry = z.infer<typeof activityEntrySchema>;
export type Card = z.infer<typeof cardSchema>;
export type List = z.infer<typeof listSchema>;
export type Board = z.infer<typeof boardSchema>;
export type BoardState = z.infer<typeof boardStateSchema>;
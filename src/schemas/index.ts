import { z } from "zod";

export const LIMITS = {
  boardTitle: 60,
  boardDescription: 500,
  listTitle: 60,
  cardTitle: 120,
  description: 2000,
  labelName: 24,
  checklistItem: 200,
  comment: 1000,
  wipLimit: 99,
} as const;

function requiredText(max: number) {
  return z.string().trim().min(1, "Can't be empty").max(max, `Max ${max} characters`);
}

const idSchema = z.string().min(1);
const timestampSchema = z.number().int().nonnegative();

export const labelColorSchema = z.enum(["mustard", "rust", "pine", "slate", "plum"]);
export const cardSortSchema = z.enum(["dueDate", "title", "newest", "oldest"]);
export const boardThemeSchema = z.enum(["pegboard", "ocean", "dusk", "clay", "graphite"]);


export const boardTitleSchema = requiredText(LIMITS.boardTitle);
export const boardDescriptionSchema = z
  .string()
  .trim()
  .max(LIMITS.boardDescription, `Max ${LIMITS.boardDescription} characters`);
export const listTitleSchema = requiredText(LIMITS.listTitle);
export const cardTitleSchema = requiredText(LIMITS.cardTitle);
export const descriptionSchema = z.string().max(LIMITS.description, `Max ${LIMITS.description} characters`);
export const labelNameSchema = requiredText(LIMITS.labelName);
export const checklistTextSchema = requiredText(LIMITS.checklistItem);
export const commentTextSchema = requiredText(LIMITS.comment);
export const wipLimitSchema = z
  .number({ error: "Enter a number" })
  .int("Whole numbers only")
  .min(1, "At least 1")
  .max(LIMITS.wipLimit, `Max ${LIMITS.wipLimit}`);


export const labelSchema = z.object({
  id: idSchema,
  name: labelNameSchema,
  color: labelColorSchema,
});

export const checklistItemSchema = z.object({
  id: idSchema,
  text: checklistTextSchema,
  done: z.boolean(),
});

export const cardCommentSchema = z.object({
  id: idSchema,
  text: commentTextSchema,
  createdAt: timestampSchema,
});

export const activityEntrySchema = z.object({
  id: idSchema,
  text: z.string(),
  createdAt: timestampSchema,
});

export const cardSchema = z.object({
  id: idSchema,
  listId: idSchema,
  title: cardTitleSchema,
  description: descriptionSchema.optional(),
  dueDate: z.string().optional(), // "YYYY-MM-DD"
  labelIds: z.array(idSchema),
  checklist: z.array(checklistItemSchema).optional(),
  comments: z.array(cardCommentSchema).optional(),
  activity: z.array(activityEntrySchema).optional(),
  cover: labelColorSchema.optional(),
  archivedAt: timestampSchema.optional(),
  createdAt: timestampSchema,
});

export const listSchema = z.object({
  id: idSchema,
  boardId: idSchema,
  title: listTitleSchema,
  cardIds: z.array(idSchema),
  wipLimit: wipLimitSchema.optional(),
  collapsed: z.boolean().optional(),
});

export const boardSchema = z.object({
  id: idSchema,
  title: boardTitleSchema,
  description: boardDescriptionSchema.optional(),
  theme: boardThemeSchema.optional(),
  listIds: z.array(idSchema),
  createdAt: timestampSchema,
});

export const boardStateSchema = z.object({
  boards: z.record(z.string(), boardSchema),
  lists: z.record(z.string(), listSchema),
  cards: z.record(z.string(), cardSchema),
  labels: z.record(z.string(), labelSchema),
  boardOrder: z.array(idSchema),
});

export const cardDetailsFormSchema = z.object({
  title: cardTitleSchema,
  description: descriptionSchema,

  dueDate: z.union([z.literal(""), z.iso.date("Invalid date")]),
});

export const labelFormSchema = labelSchema.pick({ name: true, color: true });
export const checklistItemFormSchema = checklistItemSchema.pick({ text: true });
export const commentFormSchema = cardCommentSchema.pick({ text: true });
export const wipLimitInputSchema = z
  .string()
  .trim()
  .transform((v) => (v === "" ? undefined : Number(v)))
  .pipe(wipLimitSchema.optional());

export type CardDetailsForm = z.infer<typeof cardDetailsFormSchema>;
export type LabelForm = z.infer<typeof labelFormSchema>;
export type ChecklistItemForm = z.infer<typeof checklistItemFormSchema>;
export type CommentForm = z.infer<typeof commentFormSchema>;

export function fieldError(schema: z.ZodType, value: string): string | null {
  if (value.trim() === "") return null;
  const result = schema.safeParse(value);
  return result.success ? null : result.error.issues[0].message;
}
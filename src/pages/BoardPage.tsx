import { Link, Navigate, useParams } from "react-router-dom";
import { useBoardStore } from "../store/boardStore";
import { Board } from "../components/Board/Board";
import { InlineEditable } from "../components/ui/InlineEditable";
import { boardDescriptionSchema, boardTitleSchema } from "../schemas";
import { BOARD_THEMES, THEME_OPTIONS, themeStyle } from "../utils/themes";

export function BoardPage() {
  const { boardId } = useParams();

  const board = useBoardStore((state) => (boardId ? state.getBoard(boardId) : undefined));
  const renameBoard = useBoardStore((state) => state.renameBoard);
  const updateBoard = useBoardStore((state) => state.updateBoard);
  // นับเป็น number ตรงๆ: selector คืนค่า primitive จึงไม่ต้องใช้ useShallow
  const archivedCount = useBoardStore((state) => (boardId ? state.getArchivedCards(boardId).length : 0));

  if (!board) return <Navigate to="/" replace />;

  const currentTheme = board.theme ?? "pegboard";

  return (
    // style เขียนทับ CSS variable ของสี → ทุกอย่างข้างในเปลี่ยนตามธีมของบอร์ดนี้
    <div style={themeStyle(currentTheme)} className="min-h-screen bg-bg">
      <header className="flex items-start gap-4 bg-bg px-6 py-4 ring-1 ring-line/40">
        <Link
          to="/"
          className="mt-1 shrink-0 font-display text-xs uppercase tracking-wide text-surface/50 hover:text-surface"
        >
          ← Boards
        </Link>

        <div className="min-w-0 flex-1">
          <InlineEditable
            value={board.title}
            onSave={(v) => renameBoard(board.id, v)}
            schema={boardTitleSchema}
            label="Rename board"
            className="px-1 font-display text-base font-bold text-surface"
          />
          <div className="mt-0.5 max-w-xl">
            <InlineEditable
              as="textarea"
              value={board.description ?? ""}
              onSave={(v) => updateBoard(board.id, { description: v })}
              schema={boardDescriptionSchema}
              label="Edit board description"
              placeholder="Add a description…"
              className="block w-full whitespace-pre-wrap px-1 text-sm text-surface/60"
            />
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5" role="radiogroup" aria-label="Board theme">
          <span className="mr-1 font-display text-[10px] uppercase tracking-wide text-surface/40">Theme</span>
          {THEME_OPTIONS.map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={currentTheme === t}
              aria-label={BOARD_THEMES[t].label}
              title={BOARD_THEMES[t].label}
              onClick={() => updateBoard(board.id, { theme: t })}
              style={{ backgroundColor: BOARD_THEMES[t].bg, borderColor: BOARD_THEMES[t].line }}
              className={`h-5 w-5 rounded-full border-2 ${
                currentTheme === t ? "outline outline-2 outline-offset-1 outline-accent" : "hover:outline hover:outline-1 hover:outline-surface/40"
              }`}
            />
          ))}
        </div>

        <Link
          to={`/board/${board.id}/archive`}
          className="mt-1 shrink-0 font-display text-xs uppercase tracking-wide text-surface/50 hover:text-surface"
        >
          Archive{archivedCount > 0 ? ` (${archivedCount})` : ""}
        </Link>
      </header>
      <Board board={board} />
    </div>
  );
}
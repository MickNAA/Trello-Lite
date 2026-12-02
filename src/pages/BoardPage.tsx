import { Link, Navigate, useParams } from "react-router-dom";
import { useBoardStore } from "../store/boardStore";
import { Board } from "../components/Board/Board";
import { InlineEditable } from "../components/ui/InlineEditable";
import { boardTitleSchema } from "../schemas";

export function BoardPage() {
  const { boardId } = useParams();

  const board = useBoardStore((state) => (boardId ? state.getBoard(boardId) : undefined));
  const renameBoard = useBoardStore((state) => state.renameBoard);
  // นับเป็น number ตรงๆ: selector คืนค่า primitive จึงไม่ต้องใช้ useShallow
  const archivedCount = useBoardStore((state) => (boardId ? state.getArchivedCards(boardId).length : 0));

  if (!board) return <Navigate to="/" replace />;

  return (
    <div>
      <header className="flex items-center gap-4 bg-bg px-6 py-4 ring-1 ring-line/40">
        <Link to="/" className="font-display text-xs uppercase tracking-wide text-surface/50 hover:text-surface">
          ← Boards
        </Link>
        <InlineEditable
          value={board.title}
          onSave={(v) => renameBoard(board.id, v)}
          schema={boardTitleSchema}
          className="font-display text-base font-bold text-surface"
        />
        <Link
          to={`/board/${board.id}/archive`}
          className="ml-auto font-display text-xs uppercase tracking-wide text-surface/50 hover:text-surface"
        >
          Archive{archivedCount > 0 ? ` (${archivedCount})` : ""}
        </Link>
      </header>
      <Board board={board} />
    </div>
  );
}
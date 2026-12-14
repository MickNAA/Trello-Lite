import { useEffect, useRef } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Home } from "./pages/Home";
import { BoardPage } from "./pages/BoardPage";
import { ArchivePage } from "./pages/ArchivePage";
import { ConfirmProvider } from "./components/ui/ConfirmProvider";
import { ToastProvider } from "./components/ui/ToastProvider";
import { useToast } from "./hooks/useToast";
import { useBoardStore } from "./store/boardStore";

function LoadIssuesNotice() {
  const issues = useBoardStore((state) => state.loadIssues);
  const clearLoadIssues = useBoardStore((state) => state.clearLoadIssues);
  const toast = useToast();
  const shownRef = useRef(false); // กัน StrictMode แสดงซ้ำ

  useEffect(() => {
    if (issues.length === 0 || shownRef.current) return;
    shownRef.current = true;
    console.warn("[trello-lite] Repaired saved data:", issues);
    toast.show({
      type: "error",
      message: `Some saved data was invalid and has been repaired (${issues.join("; ")}). The original was backed up.`,
      duration: 10000,
    });
    clearLoadIssues();
  }, [issues, clearLoadIssues, toast]);

  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <ConfirmProvider>
          <LoadIssuesNotice />
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/board/:boardId" element={<BoardPage />} />
            <Route path="/board/:boardId/archive" element={<ArchivePage />} />
          </Routes>
        </ConfirmProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

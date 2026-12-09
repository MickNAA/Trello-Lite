import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Home } from "./pages/Home";
import { BoardPage } from "./pages/BoardPage";
import { ArchivePage } from "./pages/ArchivePage";
import { ConfirmProvider } from "./components/ui/ConfirmProvider";

export default function App() {
  return (
    <BrowserRouter>
      {/* ครอบทั้งแอป: หน้าไหน/component ไหนก็เรียก useConfirm() ได้ */}
      <ConfirmProvider>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/board/:boardId" element={<BoardPage />} />
          <Route path="/board/:boardId/archive" element={<ArchivePage />} />
        </Routes>
      </ConfirmProvider>
    </BrowserRouter>
  );
}
import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Analytics } from '@vercel/analytics/react';
import { AppProvider } from './context/AppContext';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { ToolPage } from './pages/ToolPage';
import { GenZVocabTool } from './tools/english';
import { ExamVocabSprintTool } from './tools/examVocabSprint';
import { AnkiVocabTool } from './tools/ankiVocab';

export function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/gen-z-vocab" element={<GenZVocabTool />} />
            <Route path="/tool/gen-z-vocab" element={<Navigate to="/gen-z-vocab" replace />} />
            <Route path="/exam-vocab-sprint" element={<ExamVocabSprintTool />} />
            <Route path="/tool/exam-vocab-sprint" element={<Navigate to="/exam-vocab-sprint" replace />} />
            <Route path="/anki-vocab" element={<AnkiVocabTool />} />
            <Route path="/tool/anki-vocab" element={<Navigate to="/anki-vocab" replace />} />
            <Route path="/tool/:slug" element={<ToolPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
        <Analytics />
      </BrowserRouter>
    </AppProvider>
  );
}

export default App;


import React, { useState, useEffect, useRef } from 'react';
import { useLiveSession } from './hooks/useLiveSession';
import type { TranscriptEntry, AssistantStatus } from './types';
import { Visualizer } from './components/Visualizer';
import { Transcript } from './components/Transcript';
import { ControlPanel } from './components/ControlPanel';
import { GithubIcon } from './components/Icons';

const App: React.FC = () => {
  const {
    startSession,
    stopSession,
    transcript,
    assistantStatus,
    isConnected,
  } = useLiveSession();
  const [isSessionActive, setIsSessionActive] = useState(false);

  const handleToggleSession = () => {
    if (isSessionActive) {
      stopSession();
      setIsSessionActive(false);
    } else {
      startSession();
      setIsSessionActive(true);
    }
  };

  return (
    <div className="flex flex-col h-screen bg-gray-900 text-white font-sans antialiased">
      <header className="flex items-center justify-between p-4 border-b border-gray-700">
        <div className="flex items-center space-x-3">
          <svg className="w-8 h-8 text-cyan-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 2L2 7l10 5 10-5-10-5z"></path>
            <path d="M2 17l10 5 10-5"></path>
            <path d="M2 12l10 5 10-5"></path>
          </svg>
          <h1 className="text-xl font-bold tracking-wider">Voice AI Assistant</h1>
        </div>
        <a href="https://github.com/google/gemini-api-cookbook" target="_blank" rel="noopener noreferrer" className="text-gray-400 hover:text-white transition-colors">
          <GithubIcon className="w-6 h-6" />
        </a>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center p-4 md:p-8 space-y-8">
        <Visualizer status={assistantStatus} />
        <ControlPanel
          isSessionActive={isSessionActive}
          isConnected={isConnected}
          onToggleSession={handleToggleSession}
        />
      </main>

      <footer className="h-1/3 p-4 bg-gray-900/50 backdrop-blur-sm border-t border-gray-700">
        <Transcript transcript={transcript} />
      </footer>
    </div>
  );
};

export default App;

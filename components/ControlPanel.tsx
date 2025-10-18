
import React from 'react';
import { MicIcon, MicOffIcon } from './Icons';

interface ControlPanelProps {
  isSessionActive: boolean;
  isConnected: boolean;
  onToggleSession: () => void;
}

export const ControlPanel: React.FC<ControlPanelProps> = ({ isSessionActive, isConnected, onToggleSession }) => {
  const buttonText = isSessionActive ? 'Stop Session' : 'Start Session';
  const Icon = isSessionActive ? MicOffIcon : MicIcon;

  return (
    <div className="flex items-center justify-center">
      <button
        onClick={onToggleSession}
        disabled={isSessionActive && !isConnected}
        className="flex items-center justify-center px-8 py-4 bg-gradient-to-r from-cyan-500 to-blue-500 text-white font-bold rounded-full shadow-lg hover:shadow-cyan-500/50 transform hover:scale-105 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:scale-100 disabled:shadow-none"
      >
        <Icon className="w-6 h-6 mr-3" />
        <span className="text-lg">{buttonText}</span>
      </button>
    </div>
  );
};

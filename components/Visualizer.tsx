
import React from 'react';
import type { AssistantStatus } from '../types';

interface VisualizerProps {
  status: AssistantStatus;
}

export const Visualizer: React.FC<VisualizerProps> = ({ status }) => {
  const getStatusText = () => {
    switch (status) {
      case 'listening': return 'Listening...';
      case 'thinking': return 'Thinking...';
      case 'speaking': return 'Speaking...';
      case 'idle': return 'Idle';
      default: return 'Ready';
    }
  };

  const baseClasses = "relative w-48 h-48 md:w-64 md:h-64 rounded-full flex items-center justify-center transition-all duration-300 ease-in-out";
  const coreClasses = "absolute w-full h-full rounded-full transition-all duration-300";
  
  let statusClasses = '';
  let ring1Classes = 'border-2 border-cyan-500/30';
  let ring2Classes = 'border-2 border-cyan-500/20';

  switch (status) {
    case 'listening':
      statusClasses = 'bg-cyan-500/10 shadow-[0_0_20px_5px] shadow-cyan-500/30';
      ring1Classes += ' animate-[spin_8s_linear_infinite]';
      ring2Classes += ' animate-[spin_12s_linear_infinite_reverse]';
      break;
    case 'thinking':
      statusClasses = 'bg-purple-500/10 shadow-[0_0_25px_8px] shadow-purple-500/40';
      ring1Classes = 'border-2 border-purple-500/40 animate-[spin_2s_ease-in-out_infinite]';
      ring2Classes = 'border-2 border-purple-500/30 animate-[spin_3s_ease-in-out_infinite_reverse]';
      break;
    case 'speaking':
      statusClasses = 'bg-teal-500/10 shadow-[0_0_30px_10px] shadow-teal-500/40 scale-105';
      ring1Classes = 'border-2 border-teal-500/50 animate-ping';
      ring2Classes = 'border-2 border-teal-500/30 animate-pulse';
      break;
    case 'idle':
    default:
      statusClasses = 'bg-gray-700/20';
      ring1Classes += ' scale-90 opacity-80';
      ring2Classes += ' scale-95 opacity-50';
      break;
  }

  return (
    <div className={`${baseClasses}`}>
      <div className={`${coreClasses} ${ring1Classes} `} style={{ width: '125%', height: '125%' }} />
      <div className={`${coreClasses} ${ring2Classes}`} style={{ width: '150%', height: '150%' }} />
      <div className={`${coreClasses} ${statusClasses}`} />
      <div className="relative z-10 text-center">
        <div className="font-mono text-lg tracking-widest uppercase text-cyan-300">
          {getStatusText()}
        </div>
      </div>
    </div>
  );
};


import React, { useRef, useEffect } from 'react';
import type { TranscriptEntry } from '../types';
import { UserIcon, BotIcon, SystemIcon } from './Icons';

interface TranscriptProps {
  transcript: TranscriptEntry[];
}

const SpeakerIcon: React.FC<{ speaker: TranscriptEntry['speaker'] }> = ({ speaker }) => {
  const commonClasses = "w-5 h-5 mr-3 flex-shrink-0";
  if (speaker === 'user') return <UserIcon className={`${commonClasses} text-cyan-400`} />;
  if (speaker === 'model') return <BotIcon className={`${commonClasses} text-teal-400`} />;
  return <SystemIcon className={`${commonClasses} text-purple-400`} />;
};

const getSpeakerStyles = (speaker: TranscriptEntry['speaker']) => {
  switch (speaker) {
    case 'user':
      return 'text-cyan-300';
    case 'model':
      return 'text-gray-100';
    case 'system':
      return 'text-purple-300 italic text-sm';
    default:
      return '';
  }
};

export const Transcript: React.FC<TranscriptProps> = ({ transcript }) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [transcript]);

  return (
    <div className="h-full w-full overflow-y-auto" ref={scrollRef}>
      <div className="space-y-4 p-4 font-mono text-sm">
        {transcript.map((entry, index) => (
          <div key={`${entry.timestamp}-${index}`} className="flex items-start">
            <SpeakerIcon speaker={entry.speaker} />
            <p className={`flex-1 ${getSpeakerStyles(entry.speaker)}`}>
              {entry.speaker !== 'system' && <span className="font-bold capitalize mr-2">{entry.speaker}:</span>}
              {entry.text}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};

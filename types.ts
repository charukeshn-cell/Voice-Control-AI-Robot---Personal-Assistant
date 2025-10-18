
export type AssistantStatus = 'idle' | 'listening' | 'thinking' | 'speaking';

export interface TranscriptEntry {
  speaker: 'user' | 'model' | 'system';
  text: string;
  timestamp: number;
}

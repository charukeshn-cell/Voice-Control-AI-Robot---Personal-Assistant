import { useState, useRef, useCallback, useEffect } from 'react';
// FIX: The type for the live session object is not exported from the SDK, so 'Connection' is incorrect.
import { GoogleGenAI, LiveServerMessage, Modality, Type, FunctionDeclaration, Blob } from "@google/genai";
import type { TranscriptEntry, AssistantStatus } from '../types';

// Helper function to decode base64 audio
const decode = (base64: string): Uint8Array => {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
};

// Helper function to decode raw PCM audio data into an AudioBuffer
async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

// FIX: Added encode and createBlob helper functions as per guidelines to handle audio encoding safely.
// Helper function to encode Uint8Array to base64
const encode = (bytes: Uint8Array): string => {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
};

// Helper function to create a Blob for the API
const createBlob = (data: Float32Array): Blob => {
  const l = data.length;
  const int16 = new Int16Array(l);
  for (let i = 0; i < l; i++) {
    int16[i] = data[i] * 32768;
  }
  return {
    data: encode(new Uint8Array(int16.buffer)),
    mimeType: 'audio/pcm;rate=16000',
  };
};

// FIX: The type for the live session object is not exported from the SDK.
// It is inferred here from the return type of the `ai.live.connect` method for type safety.
type LiveSession = Awaited<ReturnType<InstanceType<typeof GoogleGenAI>['live']['connect']>>;

export const useLiveSession = () => {
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [assistantStatus, setAssistantStatus] = useState<AssistantStatus>('idle');
  const [isConnected, setIsConnected] = useState(false);

  // FIX: Using the inferred LiveSession type as the session type is not exported.
  const sessionPromiseRef = useRef<Promise<LiveSession> | null>(null);
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const microphoneStreamRef = useRef<MediaStream | null>(null);

  const currentInputTranscriptionRef = useRef('');
  const currentOutputTranscriptionRef = useRef('');
  
  const nextStartTimeRef = useRef(0);
  const audioSourcesRef = useRef(new Set<AudioBufferSourceNode>());

  const controlLightFunctionDeclaration: FunctionDeclaration = {
      name: 'controlLight',
      parameters: {
          type: Type.OBJECT,
          description: 'Set the brightness and color temperature of a room light.',
          properties: {
              brightness: {
                  type: Type.NUMBER,
                  description: 'Light level from 0 to 100. Zero is off and 100 is full brightness.',
              },
              colorTemperature: {
                  type: Type.STRING,
                  description: 'Color temperature of the light fixture such as `daylight`, `cool` or `warm`.',
              },
          },
          required: ['brightness', 'colorTemperature'],
      },
  };

  const playMusicFunctionDeclaration: FunctionDeclaration = {
    name: 'playMusic',
    parameters: {
      type: Type.OBJECT,
      description: 'Searches for and plays a song.',
      properties: {
        songName: {
          type: Type.STRING,
          description: 'The name of the song to play. e.g. "Bohemian Rhapsody"',
        },
        artistName: {
          type: Type.STRING,
          description: 'The name of the artist. e.g. "Queen"',
        },
      },
      required: ['songName'],
    },
  };

  const addTranscriptEntry = (entry: Omit<TranscriptEntry, 'timestamp'>) => {
    setTranscript(prev => [...prev, { ...entry, timestamp: Date.now() }]);
  };

  const startSession = useCallback(async () => {
    if (!process.env.API_KEY) {
      addTranscriptEntry({ speaker: 'system', text: 'API_KEY environment variable not set.' });
      return;
    }
    setTranscript([]);
    addTranscriptEntry({ speaker: 'system', text: 'Connecting...' });
    setAssistantStatus('listening');

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      
      outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      nextStartTimeRef.current = 0;
      
      sessionPromiseRef.current = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
          },
          tools: [{ functionDeclarations: [controlLightFunctionDeclaration, playMusicFunctionDeclaration] }],
          systemInstruction: 'You are a helpful and friendly robot assistant. You can control lights and play music. Keep your responses concise.',
        },
        callbacks: {
          onopen: async () => {
            setIsConnected(true);
            addTranscriptEntry({ speaker: 'system', text: 'Connection opened. Start speaking.' });
            
            inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
            microphoneStreamRef.current = await navigator.mediaDevices.getUserMedia({ audio: true });
            
            const source = inputAudioContextRef.current.createMediaStreamSource(microphoneStreamRef.current);
            scriptProcessorRef.current = inputAudioContextRef.current.createScriptProcessor(4096, 1, 1);
            
            // FIX: Refactored audio processing to use createBlob helper and prevent potential stack overflow.
            scriptProcessorRef.current.onaudioprocess = (audioProcessingEvent) => {
              const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
              const pcmBlob = createBlob(inputData);
              sessionPromiseRef.current?.then((session) => {
                session.sendRealtimeInput({ media: pcmBlob });
              });
            };
            
            source.connect(scriptProcessorRef.current);
            scriptProcessorRef.current.connect(inputAudioContextRef.current.destination);
          },
          onmessage: async (message: LiveServerMessage) => {
            if (message.serverContent?.inputTranscription) {
              currentInputTranscriptionRef.current += message.serverContent.inputTranscription.text;
            }
            if (message.serverContent?.outputTranscription) {
              setAssistantStatus('speaking');
              currentOutputTranscriptionRef.current += message.serverContent.outputTranscription.text;
            }
            if(message.toolCall) {
              setAssistantStatus('thinking');
              for (const fc of message.toolCall.functionCalls) {
                const args = JSON.stringify(fc.args);
                addTranscriptEntry({ speaker: 'system', text: `Function Call: ${fc.name}(${args})` });

                if (fc.name === 'playMusic') {
                  const { songName, artistName } = fc.args as { songName: string, artistName?: string };
                  let playingText = `Now playing "${songName}"`;
                  if (artistName) {
                    playingText += ` by ${artistName}`;
                  }
                  playingText += `.`;
                  addTranscriptEntry({ speaker: 'system', text: playingText });
                }

                sessionPromiseRef.current?.then((session) => {
                  session.sendToolResponse({
                    functionResponses: { id: fc.id, name: fc.name, response: { result: "ok" } }
                  });
                });
              }
            }
            if (message.serverContent?.turnComplete) {
              if (currentInputTranscriptionRef.current) {
                addTranscriptEntry({ speaker: 'user', text: currentInputTranscriptionRef.current });
                currentInputTranscriptionRef.current = '';
              }
              if (currentOutputTranscriptionRef.current) {
                addTranscriptEntry({ speaker: 'model', text: currentOutputTranscriptionRef.current });
                currentOutputTranscriptionRef.current = '';
              }
              setAssistantStatus('listening');
            }
            
            const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (base64Audio && outputAudioContextRef.current) {
              const audioContext = outputAudioContextRef.current;
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, audioContext.currentTime);
              
              const audioBuffer = await decodeAudioData(decode(base64Audio), audioContext, 24000, 1);
              
              const source = audioContext.createBufferSource();
              source.buffer = audioBuffer;
              source.connect(audioContext.destination);
              
              source.addEventListener('ended', () => {
                audioSourcesRef.current.delete(source);
                if (audioSourcesRef.current.size === 0) {
                    setAssistantStatus('listening');
                }
              });
              
              source.start(nextStartTimeRef.current);
              nextStartTimeRef.current += audioBuffer.duration;
              audioSourcesRef.current.add(source);
            }

            // FIX: Added handling for interruption messages.
            const interrupted = message.serverContent?.interrupted;
            if (interrupted) {
              for (const source of audioSourcesRef.current.values()) {
                source.stop();
              }
              audioSourcesRef.current.clear();
              nextStartTimeRef.current = 0;
              setAssistantStatus('listening');
            }
          },
          onerror: (e: ErrorEvent) => {
            console.error(e);
            addTranscriptEntry({ speaker: 'system', text: `Error: ${e.message}` });
            setIsConnected(false);
            setAssistantStatus('idle');
          },
          onclose: () => {
            addTranscriptEntry({ speaker: 'system', text: 'Connection closed.' });
            setIsConnected(false);
            setAssistantStatus('idle');
            // Clean up resources
            microphoneStreamRef.current?.getTracks().forEach(track => track.stop());
            scriptProcessorRef.current?.disconnect();
            inputAudioContextRef.current?.close();
            outputAudioContextRef.current?.close();
          },
        }
      });
    } catch (error) {
      console.error(error);
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
      addTranscriptEntry({ speaker: 'system', text: `Failed to start session: ${errorMessage}` });
      setAssistantStatus('idle');
    }
  }, []);

  const stopSession = useCallback(async () => {
    sessionPromiseRef.current?.then(session => session.close());
    sessionPromiseRef.current = null;
  }, []);

  return { startSession, stopSession, transcript, assistantStatus, isConnected };
};

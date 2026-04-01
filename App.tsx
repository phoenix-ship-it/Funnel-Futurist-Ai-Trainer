import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { AppConfig, ProspectCard, EvaluationResult, ProspectSource, TranscriptItem } from './types';
import { generateProspect, parseCustomProspect, generateEvaluation } from './services/gemini';
import { generateSystemInstruction, MODEL_ID_LIVE } from './constants';
import { createBlob, decodeAudioData, decode } from './utils/audio';
import SetupForm from './components/SetupForm';
import ResultsView from './components/ResultsView';
import AudioVisualizer from './components/AudioVisualizer';

const App: React.FC = () => {
  // State
  const [view, setView] = useState<'setup' | 'active' | 'evaluating' | 'results'>('setup');
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [prospect, setProspect] = useState<ProspectCard | null>(null);
  const [evaluation, setEvaluation] = useState<EvaluationResult | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isProcessingSetup, setIsProcessingSetup] = useState(false);
  
  // Audio Refs
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const sourceNodesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  
  // Gemini Session Ref
  const sessionPromiseRef = useRef<Promise<any> | null>(null);
  const transcriptRef = useRef<TranscriptItem[]>([]);

  // Cleanup function for audio and session
  const cleanup = () => {
    // Stop tracks
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
    }
    
    // Close Audio Contexts safely
    if (inputAudioContextRef.current && inputAudioContextRef.current.state !== 'closed') {
      inputAudioContextRef.current.close().catch(() => {});
    }
    if (outputAudioContextRef.current && outputAudioContextRef.current.state !== 'closed') {
      outputAudioContextRef.current.close().catch(() => {});
    }
    
    // Stop playing sources
    sourceNodesRef.current.forEach(node => {
      try { node.stop(); } catch(e) {}
    });
    sourceNodesRef.current.clear();
    
    // Disconnect processor
    if (processorRef.current) {
      try { processorRef.current.disconnect(); } catch(e) {}
    }

    // Close session if it exists
    if (sessionPromiseRef.current) {
      sessionPromiseRef.current.then(session => {
        try { session.close(); } catch(e) { console.warn("Session close error", e); }
      });
      sessionPromiseRef.current = null;
    }
    
    setIsConnected(false);
  };

  useEffect(() => {
    return cleanup;
  }, []);

  const handleSetupComplete = async (newConfig: AppConfig) => {
    setIsProcessingSetup(true);
    setError(null);
    setConfig(newConfig);

    try {
      // 1. Generate/Parse Prospect
      let newProspect: ProspectCard;
      if (newConfig.prospectSource === ProspectSource.GENERATE) {
        newProspect = await generateProspect(newConfig);
      } else {
        newProspect = await parseCustomProspect(newConfig.customProspectDetails || '');
      }
      setProspect(newProspect);

      // 2. Start Live Session
      await startLiveSession(newConfig, newProspect);
      
      setView('active');
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to initialize session');
    } finally {
      setIsProcessingSetup(false);
    }
  };

  const startLiveSession = async (cfg: AppConfig, prspct: ProspectCard) => {
    cleanup();
    transcriptRef.current = [];

    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    // Audio Context Setup
    inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
    outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    streamRef.current = stream;
    
    const inputNode = inputAudioContextRef.current.createGain(); // not strictly needed but good for gain control
    const outputNode = outputAudioContextRef.current.createGain();

    const systemInstruction = generateSystemInstruction(cfg, prspct);

    const sessionPromise = ai.live.connect({
      model: MODEL_ID_LIVE,
      callbacks: {
        onopen: () => {
          setIsConnected(true);
          const source = inputAudioContextRef.current!.createMediaStreamSource(stream);
          const scriptProcessor = inputAudioContextRef.current!.createScriptProcessor(4096, 1, 1);
          processorRef.current = scriptProcessor;

          scriptProcessor.onaudioprocess = (e) => {
            const inputData = e.inputBuffer.getChannelData(0);
            const pcmBlob = createBlob(inputData);
            sessionPromise.then(session => session.sendRealtimeInput({ media: pcmBlob }));
          };

          source.connect(scriptProcessor);
          scriptProcessor.connect(inputAudioContextRef.current!.destination);
        },
        onmessage: async (msg: LiveServerMessage) => {
           // Handle Output Audio
           const audioData = msg.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
           if (audioData) {
             if (outputAudioContextRef.current) {
                nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outputAudioContextRef.current.currentTime);
                const audioBuffer = await decodeAudioData(
                  decode(audioData),
                  outputAudioContextRef.current,
                  24000,
                  1
                );
                
                const source = outputAudioContextRef.current.createBufferSource();
                source.buffer = audioBuffer;
                source.connect(outputNode);
                source.connect(outputAudioContextRef.current.destination);
                
                source.onended = () => sourceNodesRef.current.delete(source);
                source.start(nextStartTimeRef.current);
                nextStartTimeRef.current += audioBuffer.duration;
                sourceNodesRef.current.add(source);
             }
           }
           
           // Handle Transcription for Evaluation Context
           if (msg.serverContent?.outputTranscription?.text) {
              transcriptRef.current.push({ role: 'ai', text: msg.serverContent.outputTranscription.text });
           }
           if (msg.serverContent?.inputTranscription?.text) {
              transcriptRef.current.push({ role: 'user', text: msg.serverContent.inputTranscription.text });
           }
           
           // Handle Interruptions
           if (msg.serverContent?.interrupted) {
             sourceNodesRef.current.forEach(node => node.stop());
             sourceNodesRef.current.clear();
             nextStartTimeRef.current = 0;
           }
        },
        onclose: () => setIsConnected(false),
        onerror: (e) => console.error("Live API Error", e)
      },
      config: {
        responseModalities: [Modality.AUDIO],
        systemInstruction: systemInstruction,
        inputAudioTranscription: {}, // Use default empty config for transcription
        outputAudioTranscription: {}, // Use default empty config for transcription
      }
    });
    
    sessionPromiseRef.current = sessionPromise;
  };

  const endSession = async () => {
    cleanup();
    setView('evaluating');
    
    try {
      if (!config || !prospect) throw new Error("Missing session data");
      
      const result = await generateEvaluation(config, prospect, transcriptRef.current);
      setEvaluation(result);
      setView('results');
    } catch (e) {
      console.error(e);
      setError("Failed to generate evaluation. Please try again.");
      setView('setup');
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 font-sans selection:bg-emerald-500/30">
      <header className="p-6 border-b border-slate-800 bg-slate-900 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 bg-emerald-500 rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-slate-900" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
              </svg>
            </div>
            <h1 className="text-xl font-bold tracking-tight">Funnel Futurist Roleplay Trainer</h1>
          </div>
          
          {view === 'active' && isConnected && (
            <div className="flex items-center space-x-2 animate-pulse">
              <div className="w-2 h-2 bg-red-500 rounded-full"></div>
              <span className="text-xs font-mono text-red-400 uppercase tracking-widest">Live Recording</span>
            </div>
          )}
        </div>
      </header>

      <main className="p-6 max-w-7xl mx-auto">
        {error && (
          <div className="bg-red-500/10 border border-red-500 text-red-200 p-4 rounded-lg mb-6">
            Error: {error}
          </div>
        )}

        {view === 'setup' && (
          <SetupForm onComplete={handleSetupComplete} isGenerating={isProcessingSetup} />
        )}

        {view === 'active' && prospect && (
          <div className="max-w-3xl mx-auto mt-12 space-y-8">
            <div className="bg-slate-800 rounded-2xl p-8 border border-slate-700 shadow-2xl relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-emerald-500 to-blue-500"></div>
              
              <div className="flex justify-between items-start mb-8">
                <div>
                  <h2 className="text-2xl font-bold text-white mb-1">{prospect.name}</h2>
                  <p className="text-slate-400 text-sm">{prospect.title}</p>
                </div>
                <div className="px-3 py-1 bg-slate-700 rounded-full text-xs text-slate-300 border border-slate-600">
                  {prospect.personality}
                </div>
              </div>

              <div className="mb-8 p-6 bg-slate-900/50 rounded-xl border border-slate-700/50">
                 <h3 className="text-xs uppercase tracking-wider text-slate-500 font-bold mb-2">Context</h3>
                 <p className="text-slate-300 leading-relaxed">{prospect.context}</p>
                 
                 <div className="mt-4 pt-4 border-t border-slate-800">
                   <h3 className="text-xs uppercase tracking-wider text-slate-500 font-bold mb-2">Goal</h3>
                   <p className="text-slate-300">{prospect.goal}</p>
                 </div>
              </div>

              <div className="space-y-4">
                <AudioVisualizer stream={streamRef.current || undefined} isActive={isConnected} />
                
                <div className="flex justify-center pt-6">
                  <button 
                    onClick={endSession}
                    className="group relative inline-flex items-center justify-center px-8 py-3 text-base font-medium text-white bg-red-600 border border-transparent rounded-full hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 transition-all"
                  >
                    <svg className="w-5 h-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 8l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2M5 3a2 2 0 00-2 2v1c0 8.284 6.716 15 15 15h1a2 2 0 002-2v-3.28a1 1 0 00-.684-.948l-4.493-1.498a1 1 0 00-1.21.502l-1.13 2.257a11.042 11.042 0 01-5.516-5.517l2.257-1.128a1 1 0 00.502-1.21L9.228 3.683A1 1 0 008.279 3H5z" />
                    </svg>
                    End Session & Evaluate
                  </button>
                </div>
                
                <p className="text-center text-xs text-slate-500 mt-4">
                  Say "PAUSE" for coaching • "RESET" to restart • "HARDER/EASIER" to adjust
                </p>
              </div>
            </div>
          </div>
        )}

        {view === 'evaluating' && (
          <div className="flex flex-col items-center justify-center mt-20 space-y-6">
             <div className="w-16 h-16 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
             <h2 className="text-2xl font-bold text-white">Analyzing Conversation...</h2>
             <p className="text-slate-400">Generating scorecard and drilling prescriptions</p>
          </div>
        )}

        {view === 'results' && evaluation && (
          <ResultsView 
            result={evaluation} 
            onRestart={() => setView('setup')} 
          />
        )}
      </main>
    </div>
  );
};

export default App;
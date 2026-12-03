import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Sparkles,
  X,
  Send,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  ArrowUpRight,
  RotateCcw,
  Globe,
} from 'lucide-react';
import { aiService } from '../../services/api';
import { useApp } from '../../context/AppContext';

const LANG_OPTIONS = [
  { code: 'auto', label: 'Auto Language', speech: 'en-IN' },
  { code: 'en', label: 'English', speech: 'en-IN' },
  { code: 'hi', label: 'हिन्दी (Hindi)', speech: 'hi-IN' },
  { code: 'pa', label: 'ਪੰਜਾਬੀ (Punjabi)', speech: 'pa-IN' },
  { code: 'mr', label: 'मराठी (Marathi)', speech: 'mr-IN' },
  { code: 'ta', label: 'தமிழ் (Tamil)', speech: 'ta-IN' },
  { code: 'te', label: 'తెలుగు (Telugu)', speech: 'te-IN' },
  { code: 'gu', label: 'ગુજરાતી (Gujarati)', speech: 'gu-IN' },
  { code: 'bn', label: 'বাংলা (Bengali)', speech: 'bn-IN' },
  { code: 'es', label: 'Español', speech: 'es-ES' },
  { code: 'fr', label: 'Français', speech: 'fr-FR' },
];

const QUICK_PROMPTS = [
  'How do I add a new farm?',
  'Check my soil moisture & status',
  'Tell me about wheat & rice thresholds',
  'मेरी फसलों और सिंचाई की सलाह बताओ',
  'ਮੇਰੇ ਖੇਤਾਂ ਵਿੱਚ ਪਾਣੀ ਕਦੋਂ ਦੇਣਾ ਹੈ?',
];

const SPEECH_CODE_MAP = {
  en: 'en-IN',
  hi: 'hi-IN',
  pa: 'pa-IN',
  mr: 'mr-IN',
  ta: 'ta-IN',
  te: 'te-IN',
  gu: 'gu-IN',
  bn: 'bn-IN',
  es: 'es-ES',
  fr: 'fr-FR',
};

function renderFormattedLine(line, idx) {
  const parts = line.split(/(\*\*[^*]+\*\*)/g);
  return (
    <p key={idx} className={line.trim() === '' ? 'h-2' : 'leading-relaxed'}>
      {parts.map((part, i) =>
        part.startsWith('**') && part.endsWith('**') ? (
          <strong key={i} className="font-semibold text-[#10291a]">
            {part.slice(2, -2)}
          </strong>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </p>
  );
}

export default function KrishiMitraChat() {
  const { forceDemo, addToast } = useApp();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [language, setLanguage] = useState('auto');
  const [voiceReplyEnabled, setVoiceReplyEnabled] = useState(true);
  const [input, setInput] = useState('');
  const [interimVoice, setInterimVoice] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [sending, setSending] = useState(false);

  const [messages, setMessages] = useState([
    {
      id: 'welcome-1',
      role: 'assistant',
      text:
        'Namaste! I am **KrishiMitra AI** (कृषिमित्र · ਕ੍ਰਿਸ਼ੀਮਿੱਤਰ).\n\n' +
        'Ask me anything by **typing or speaking in any language** about crops, soil moisture, adding farms, weather alerts, irrigation scheduling, or water savings.',
      actions: [
        { label: 'Dashboard Overview', route: '/dashboard' },
        { label: 'My Farms', route: '/dashboard/farms' },
      ],
      language: 'en',
    },
  ]);

  const scrollEndRef = useRef(null);
  const recognitionRef = useRef(null);
  const inputRef = useRef(null);

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending, open]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore
      }
      if (ttsSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [ttsSupported]);

  const stopSpeaking = () => {
    if (ttsSupported) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  };

  const speakText = (rawText, langCode = 'en') => {
    if (!ttsSupported) return;
    window.speechSynthesis.cancel();
    const clean = rawText.replace(/\*\*/g, '').replace(/•/g, '').trim();
    if (!clean) return;

    const utter = new SpeechSynthesisUtterance(clean);
    const targetBcp = SPEECH_CODE_MAP[langCode] || 'en-IN';
    utter.lang = targetBcp;

    const voices = window.speechSynthesis.getVoices();
    const matched =
      voices.find((v) => v.lang.toLowerCase() === targetBcp.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(langCode.toLowerCase()));
    if (matched) utter.voice = matched;
    utter.rate = 1.0;

    utter.onstart = () => setIsSpeaking(true);
    utter.onend = () => setIsSpeaking(false);
    utter.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utter);
  };

  const sendMessage = async (textOverride = null, shouldSpeak = false) => {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;

    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
    };
    setMessages((prev) => [...prev, userMsg]);
    if (!textOverride) setInput('');
    setInterimVoice('');
    setSending(true);

    try {
      const res = await aiService.chat(text, language, forceDemo);
      const botMsg = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: res.reply || 'Sorry, I could not generate a response right now.',
        actions: res.actions || [],
        language: res.language || 'en',
        isDemo: Boolean(res.isDemo),
      };
      setMessages((prev) => [...prev, botMsg]);
      if (voiceReplyEnabled && (shouldSpeak || isListening)) {
        speakText(botMsg.text, botMsg.language);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: 'Unable to reach KrishiMitra AI right now. Please try again.',
          actions: [],
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const toggleVoiceInput = () => {
    if (!speechSupported) {
      addToast('Voice recognition is not supported in this browser; please type your question.', 'info');
      return;
    }

    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
      return;
    }

    stopSpeaking();
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new SpeechRec();
    const opt = LANG_OPTIONS.find((l) => l.code === language) || LANG_OPTIONS[0];
    rec.lang = opt.speech;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.continuous = false;

    let finalTranscript = '';

    rec.onstart = () => {
      setIsListening(true);
      setInterimVoice('');
    };

    rec.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += piece + ' ';
        } else {
          interim += piece;
        }
      }
      setInterimVoice((finalTranscript + interim).trim());
    };

    rec.onerror = (ev) => {
      setIsListening(false);
      setInterimVoice('');
      if (ev.error !== 'no-speech' && ev.error !== 'aborted') {
        addToast(`Voice input stopped (${ev.error}).`, 'info');
      }
    };

    rec.onend = () => {
      setIsListening(false);
      const spoken = finalTranscript.trim();
      if (spoken) {
        sendMessage(spoken, true);
      }
    };

    recognitionRef.current = rec;
    try {
      rec.start();
    } catch {
      setIsListening(false);
    }
  };

  const handleReset = () => {
    stopSpeaking();
    setMessages((prev) => [prev[0]]);
  };

  return (
    <div className="fixed bottom-5 right-5 z-[80] flex flex-col items-end pointer-events-none">
      {/* Animated Chat Panel */}
      <div
        aria-hidden={!open}
        className={`km-panel mb-3 w-[min(410px,calc(100vw-24px))] rounded-2xl bg-[#f6f8f4]/95 backdrop-blur-xl border border-[#10291a]/15 shadow-2xl overflow-hidden flex flex-col ${
          open ? 'km-panel-open pointer-events-auto' : 'km-panel-closed pointer-events-none'
        }`}
        style={{ height: open ? 'min(610px, calc(100vh - 110px))' : '0px' }}
      >
        {/* Header */}
        <div className="bg-[#10291a] text-white px-4 py-3.5 flex items-center justify-between gap-2 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative w-10 h-10 rounded-xl bg-[#123d2a] border border-[#c6f35c]/40 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5 text-[#c6f35c]" />
              <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#c6f35c] border-2 border-[#10291a]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold tracking-tight truncate">
                  KrishiMitra AI
                </h2>
                <span className="px-1.5 py-0.5 rounded bg-[#c6f35c] text-[#10291a] font-mono text-[9px] uppercase tracking-wider font-semibold">
                  कृषिमित्र
                </span>
              </div>
              <div className="text-[11px] text-[#b4c7ba] flex items-center gap-1.5">
                {isSpeaking ? (
                  <span className="inline-flex items-center gap-1 text-[#c6f35c]">
                    <span className="km-wave">
                      <i />
                      <i />
                      <i />
                    </span>
                    Speaking...
                  </span>
                ) : isListening ? (
                  <span className="text-[#c6f35c]">Listening to your voice...</span>
                ) : (
                  <span>Text & Voice · Any Language</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (isSpeaking) stopSpeaking();
                setVoiceReplyEnabled((v) => !v);
              }}
              title={voiceReplyEnabled ? 'Voice replies enabled' : 'Voice replies muted'}
              aria-label="Toggle voice replies"
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                voiceReplyEnabled
                  ? 'text-[#c6f35c] hover:bg-white/10'
                  : 'text-white/50 hover:bg-white/10'
              }`}
            >
              {voiceReplyEnabled ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={handleReset}
              title="Reset conversation"
              aria-label="Reset conversation"
              className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                setOpen(false);
              }}
              aria-label="Close KrishiMitra AI"
              className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Language & Quick Guide Bar */}
        <div className="px-3.5 py-2 bg-white border-b border-[#10291a]/10 flex items-center justify-between gap-2 shrink-0">
          <div className="inline-flex items-center gap-1.5 text-xs text-[#2c4434]">
            <Globe className="w-3.5 h-3.5 text-[#087f5b]" />
            <span className="font-mono text-[10px] uppercase tracking-wider">Language:</span>
          </div>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            aria-label="Chat and voice language"
            className="text-xs px-2.5 py-1 rounded-lg bg-[#f6f8f4] border border-[#10291a]/15 text-[#10291a] focus:outline-none focus:ring-2 focus:ring-[#087f5b]/30"
          >
            {LANG_OPTIONS.map((opt) => (
              <option key={opt.code} value={opt.code}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Quick Prompts Strip */}
        <div className="px-3 py-2 bg-[#f6f8f4] border-b border-[#10291a]/8 flex gap-1.5 overflow-x-auto shrink-0 no-scrollbar">
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => sendMessage(q, false)}
              className="shrink-0 px-2.5 py-1 rounded-full bg-white border border-[#10291a]/12 text-[11px] text-[#123d2a] hover:bg-[#c6f35c]/45 hover:border-[#087f5b]/30 transition-all cursor-pointer"
            >
              {q}
            </button>
          ))}
        </div>

        {/* Messages Stream */}
        <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
          {messages.map((m) => {
            const isUser = m.role === 'user';
            return (
              <div
                key={m.id}
                className={`km-msg-in flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[13px] shadow-xs ${
                    isUser
                      ? 'bg-[#123d2a] text-white rounded-br-xs'
                      : 'bg-white border border-[#10291a]/10 text-[#2c4434] rounded-bl-xs'
                  }`}
                >
                  {isUser ? (
                    <p className="leading-relaxed">{m.text}</p>
                  ) : (
                    <div className="space-y-1">
                      {m.text.split('\n').map((line, i) => renderFormattedLine(line, i))}
                    </div>
                  )}

                  {/* Quick-navigate Action Chips */}
                  {!isUser && m.actions && m.actions.length > 0 && (
                    <div className="mt-2.5 pt-2 border-t border-[#10291a]/8 flex flex-wrap gap-1.5">
                      {m.actions.map((act) => (
                        <button
                          key={act.route}
                          type="button"
                          onClick={() => {
                            navigate(act.route);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#e5eee6] hover:bg-[#c6f35c] text-[#10291a] text-[11px] font-medium transition-colors cursor-pointer"
                        >
                          <span>{act.label}</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {!isUser && ttsSupported && (
                  <button
                    type="button"
                    onClick={() =>
                      isSpeaking ? stopSpeaking() : speakText(m.text, m.language || 'en')
                    }
                    className="mt-1 ml-1 inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-[#7a897f] hover:text-[#087f5b] cursor-pointer"
                  >
                    <Volume2 className="w-3 h-3" />
                    <span>{isSpeaking ? 'Stop Voice' : 'Listen'}</span>
                  </button>
                )}
              </div>
            );
          })}

          {sending && (
            <div className="km-msg-in flex items-start">
              <div className="rounded-2xl rounded-bl-xs bg-white border border-[#10291a]/10 px-4 py-3 flex items-center gap-1.5">
                <span className="km-typing-dot" />
                <span className="km-typing-dot" style={{ animationDelay: '0.15s' }} />
                <span className="km-typing-dot" style={{ animationDelay: '0.3s' }} />
              </div>
            </div>
          )}

          {isListening && (
            <div className="km-msg-in rounded-xl bg-[#10291a] text-white px-3.5 py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="km-wave km-wave-lg">
                  <i />
                  <i />
                  <i />
                  <i />
                </span>
                <span className="text-xs text-[#c6f35c] truncate">
                  {interimVoice || 'Speak now in any language...'}
                </span>
              </div>
              <button
                type="button"
                onClick={toggleVoiceInput}
                className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-white/15 hover:bg-white/25 cursor-pointer shrink-0"
              >
                Done
              </button>
            </div>
          )}

          <div ref={scrollEndRef} />
        </div>

        {/* Input Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(null, false);
          }}
          className="p-3 bg-white border-t border-[#10291a]/10 flex items-center gap-2 shrink-0"
        >
          <button
            type="button"
            onClick={toggleVoiceInput}
            aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
            title={speechSupported ? 'Speak in any language' : 'Voice input unsupported'}
            className={`relative w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-all cursor-pointer ${
              isListening
                ? 'bg-red-600 text-white km-mic-active'
                : 'bg-[#e5eee6] text-[#123d2a] hover:bg-[#c6f35c]'
            }`}
          >
            {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>

          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask KrishiMitra in any language..."
            aria-label="Ask KrishiMitra AI"
            className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#f6f8f4] border border-[#10291a]/12 text-sm text-[#10291a] placeholder:text-[#7a897f] focus:outline-none focus:ring-2 focus:ring-[#087f5b]/30"
          />

          <button
            type="submit"
            disabled={!input.trim() || sending}
            aria-label="Send message"
            className="w-10 h-10 rounded-xl bg-[#123d2a] text-[#c6f35c] hover:bg-[#087f5b] hover:text-white flex items-center justify-center shrink-0 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>

      {/* Floating Animated Launcher Button */}
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => {
            const next = !prev;
            if (next) {
              setTimeout(() => inputRef.current?.focus(), 220);
            } else {
              stopSpeaking();
            }
            return next;
          });
        }}
        aria-label={open ? 'Close KrishiMitra AI chat' : 'Open KrishiMitra AI chat'}
        className="pointer-events-auto group relative flex items-center gap-2.5 px-4 py-3 rounded-full bg-[#10291a] text-white border border-[#c6f35c]/45 shadow-xl hover:scale-[1.04] active:scale-[0.98] transition-all duration-300 cursor-pointer"
      >
        {!open && <span className="km-fab-ring" aria-hidden="true" />}
        <span className="w-7 h-7 rounded-full bg-[#c6f35c] text-[#10291a] flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:rotate-12">
          {open ? <X className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
        </span>
        <span className="text-xs font-semibold tracking-tight pr-1">
          {open ? 'Close KrishiMitra' : 'KrishiMitra AI'}
        </span>
      </button>
    </div>
  );
}

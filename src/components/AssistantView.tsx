import { useEffect, useRef, useState } from 'react';
import {
  ExternalLink,
  Loader2,
  Play,
  RotateCcw,
  Send,
  Volume2,
} from 'lucide-react';
import type { ConversationMessage, NewsStory } from '../types/news.ts';
import { VoiceInputBar } from './VoiceInputBar.tsx';

interface AssistantViewProps {
  messages: ConversationMessage[];
  activeStory: NewsStory | null;
  interruptedStoryTitle: string | null;
  isSending: boolean;
  error?: string | null;
  prefilledQuestion: string | null;
  language: string;
  onClearPrefill: () => void;
  onSendQuestion: (question: string) => Promise<void>;
  onSpeakText: (text: string) => void;
  onResumeBriefing: () => void;
}

const SUGGESTED_PROMPTS = [
  'Why should students care about this?',
  'Explain this story more simply',
  'Tell me more about the second story',
  'I only have 2 minutes today',
];

export function AssistantView({
  messages,
  activeStory,
  interruptedStoryTitle,
  isSending,
  error,
  prefilledQuestion,
  language,
  onClearPrefill,
  onSendQuestion,
  onSpeakText,
  onResumeBriefing,
}: AssistantViewProps) {
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (prefilledQuestion) {
      setInput(prefilledQuestion);
      onClearPrefill();
    }
  }, [prefilledQuestion, onClearPrefill]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isSending]);

  const handleSend = async (textToSend?: string) => {
    const trimmed = (textToSend ?? input).trim();
    if (!trimmed || isSending) return;
    if (!textToSend) setInput('');
    await onSendQuestion(trimmed);
  };

  return (
    <section className="max-w-4xl mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-8 pb-28 md:pb-12 space-y-5">
      {interruptedStoryTitle && (
        <div className="wood-grain-dark text-[#FAF7F0] rounded-xl px-5 py-3.5 border border-[#B89554]/50 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#D5B36A]">
              Briefing Paused
            </p>
            <p className="text-sm font-medium truncate">{interruptedStoryTitle}</p>
          </div>
          <button
            type="button"
            onClick={onResumeBriefing}
            className="brass-button text-[#2C1B10] text-xs font-semibold px-4 py-2 rounded-lg inline-flex items-center gap-1.5 shrink-0"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Resume Briefing</span>
          </button>
        </div>
      )}

      <div className="bg-[#FAF7F0] border border-[#C8AD88]/55 rounded-xl shadow-[0_14px_34px_-18px_rgba(48,45,41,0.22)] overflow-hidden flex flex-col">
        <div className="border-b border-[#C8AD88]/45 px-5 sm:px-6 py-4 bg-[#F2E9D9]/75 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-mono uppercase tracking-wider text-[#8A847A]">
              Ask Your Radio Host
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#302D29]">
              Conversational Studio
            </h1>
          </div>
          {interruptedStoryTitle && (
            <button
              type="button"
              onClick={onResumeBriefing}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-[#C8AD88] bg-[#FAF7F0] text-xs font-semibold text-[#302D29] inline-flex items-center gap-1.5 hover:bg-[#E9DDC9]"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#B89554]" />
              <span>Back to Radio</span>
            </button>
          )}
        </div>

        {/* Voice Input Bar */}
        <div className="px-5 sm:px-6 py-4 bg-[#E9DDC9]/45 border-b border-[#C8AD88]/40 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <VoiceInputBar
              language={language}
              disabled={isSending}
              label="Tap to Speak"
              onDictated={(spokenText) => {
                setInput(spokenText);
                handleSend(spokenText);
              }}
            />
            {activeStory && (
              <p className="text-xs text-[#55514B] truncate max-w-xs">
                Story: <strong>{activeStory.title}</strong>
              </p>
            )}
          </div>
        </div>

        {/* Quick Prompts */}
        <div className="px-5 sm:px-6 py-3 border-b border-[#C8AD88]/30 bg-[#FAF7F0] flex flex-wrap gap-2">
          {SUGGESTED_PROMPTS.map((promptText) => (
            <button
              key={promptText}
              type="button"
              onClick={() => handleSend(promptText)}
              disabled={isSending}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#F2E9D9] border border-[#C8AD88]/65 text-[#55514B] hover:text-[#302D29] hover:bg-[#E9DDC9] transition-colors"
            >
              {promptText}
            </button>
          ))}
        </div>

        {error && (
          <div className="mx-5 sm:mx-6 mt-3 p-3 rounded-lg bg-[#8A2E20]/10 border border-[#8A2E20]/35 text-xs text-[#8A2E20]">
            {error}
          </div>
        )}

        {/* Conversation Thread */}
        <div className="p-5 sm:p-6 space-y-4 max-h-[400px] overflow-y-auto bg-[#FAF7F0]">
          {messages.length === 0 ? (
            <p className="py-8 text-center font-serif text-base text-[#55514B]">
              Speak naturally or type a question below. Your host remembers the current broadcast and checks verified reporting.
            </p>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div key={msg.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                  <div
                    className={`max-w-2xl rounded-xl px-4 py-3.5 space-y-2 border ${
                      isUser
                        ? 'bg-[#302D29] text-[#FAF7F0] border-[#302D29]'
                        : 'bg-[#F2E9D9]/80 text-[#302D29] border-[#C8AD88]/55'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-4 text-[11px] opacity-75">
                      <span className="font-bold">{isUser ? 'You' : 'News in 5 Host'}</span>
                      <span className="font-mono tabular-nums">
                        {new Date(msg.timestamp).toLocaleTimeString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>

                    <p className="font-serif text-sm sm:text-base leading-relaxed whitespace-pre-line">
                      {msg.content}
                    </p>

                    {!isUser && (
                      <div className="pt-2 border-t border-[#C8AD88]/35 flex flex-wrap items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => onSpeakText(msg.content)}
                          className="text-xs font-semibold text-[#302D29] hover:text-[#B89554] inline-flex items-center gap-1"
                        >
                          <Volume2 className="w-3.5 h-3.5 text-[#B89554]" />
                          <span>Listen</span>
                        </button>

                        {msg.sources && msg.sources.length > 0 && (
                          <div className="flex flex-wrap items-center gap-3 text-xs">
                            {msg.sources.slice(0, 3).map((src, idx) => (
                              <a
                                key={idx}
                                href={src.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[#55514B] hover:text-[#302D29] underline underline-offset-2 inline-flex items-center gap-1 max-w-[160px] truncate"
                              >
                                <span className="truncate">{src.title}</span>
                                <ExternalLink className="w-3 h-3 shrink-0" />
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}

          {isSending && (
            <div className="flex items-center gap-2 text-xs text-[#55514B] italic">
              <Loader2 className="w-4 h-4 animate-spin text-[#B89554]" />
              <span>Checking verified sources...</span>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Text Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="p-4 border-t border-[#C8AD88]/45 bg-[#F2E9D9]/65 flex items-center gap-2.5"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a question or say 'I only have 2 minutes'..."
            maxLength={500}
            className="flex-1 min-h-[44px] px-4 py-2 rounded-lg bg-[#FAF7F0] border border-[#C8AD88] text-sm text-[#302D29] placeholder:text-[#8A847A] focus:outline-none focus:ring-2 focus:ring-[#B89554]"
          />
          <button
            type="submit"
            disabled={!input.trim() || isSending}
            aria-label="Send question"
            className="min-h-[44px] px-5 py-2 rounded-lg wood-grain-dark text-[#FAF7F0] text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-50"
          >
            <Send className="w-4 h-4 text-[#D5B36A]" />
            <span className="hidden sm:inline">Ask</span>
          </button>
        </form>
      </div>
    </section>
  );
}

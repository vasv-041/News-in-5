import { useState } from 'react';
import { Bookmark, Clock, Compass, ExternalLink, MessageSquare, Play, Trash2 } from 'lucide-react';
import type {
  ConversationMessage,
  ListeningHistoryItem,
  NewsStory,
  SavedBookmark,
} from '../types/news.ts';

interface SavedHistoryViewProps {
  bookmarks: SavedBookmark[];
  history: ListeningHistoryItem[];
  conversations: ConversationMessage[];
  onRemoveBookmark: (id: string) => void;
  onPlayBookmarkedStory: (story: NewsStory) => void;
  onOpenStoryPerspective: (story: NewsStory) => void;
  onOpenAssistant: () => void;
}

type TabKey = 'bookmarks' | 'history' | 'conversations';

export function SavedHistoryView({
  bookmarks,
  history,
  conversations,
  onRemoveBookmark,
  onPlayBookmarkedStory,
  onOpenStoryPerspective,
  onOpenAssistant,
}: SavedHistoryViewProps) {
  const [activeTab, setActiveTab] = useState<TabKey>('bookmarks');

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-28 md:pb-12">
      <div className="bg-[#FAF7F0] border border-[#C8AD88]/55 rounded-xl shadow-[0_14px_32px_-20px_rgba(48,45,41,0.22)] overflow-hidden">
        {/* Header & Tabs */}
        <div className="border-b border-[#C8AD88]/45 px-6 sm:px-8 py-5 bg-[#F2E9D9]/70 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-[#8A847A] font-semibold">
              Personal Archive
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#302D29] mt-0.5">
              Saved Stories &amp; History
            </h1>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#E9DDC9] border border-[#C8AD88]/60">
            <button
              type="button"
              onClick={() => setActiveTab('bookmarks')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors inline-flex items-center gap-1.5 ${
                activeTab === 'bookmarks'
                  ? 'bg-[#302D29] text-[#FAF7F0]'
                  : 'text-[#55514B] hover:text-[#302D29]'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>Bookmarks ({bookmarks.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors inline-flex items-center gap-1.5 ${
                activeTab === 'history'
                  ? 'bg-[#302D29] text-[#FAF7F0]'
                  : 'text-[#55514B] hover:text-[#302D29]'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Briefings ({history.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('conversations')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors inline-flex items-center gap-1.5 ${
                activeTab === 'conversations'
                  ? 'bg-[#302D29] text-[#FAF7F0]'
                  : 'text-[#55514B] hover:text-[#302D29]'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Q&amp;A ({Math.floor(conversations.length / 2)})</span>
            </button>
          </div>
        </div>

        <div className="p-6 sm:p-8">
          {/* Bookmarks Tab */}
          {activeTab === 'bookmarks' && (
            <div className="space-y-4">
              {bookmarks.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <p className="font-serif text-base text-[#55514B]">
                    No bookmarked stories yet.
                  </p>
                  <p className="text-xs text-[#8A847A]">
                    Tap Save on any story in your Radio Dashboard or Live Player to archive it here.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-[#C8AD88]/35">
                  {bookmarks.map((bm) => (
                    <li key={bm.id} className="py-4 first:pt-0 last:pb-0 space-y-2.5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1 max-w-2xl">
                          <p className="text-xs text-[#8A847A]">
                            {bm.story.source} · {bm.story.publishedAt} · {bm.story.category}
                          </p>
                          <h2 className="font-display text-lg font-bold text-[#302D29]">
                            {bm.story.title}
                          </h2>
                          <p className="font-serif text-sm text-[#55514B]">
                            {bm.story.summary}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onPlayBookmarkedStory(bm.story)}
                            className="min-h-[38px] px-3 py-1.5 rounded-lg brass-button text-[#2C1B10] text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                            <span>Listen</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenStoryPerspective(bm.story)}
                            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#F2E9D9] border border-[#C8AD88] text-xs font-semibold text-[#302D29] inline-flex items-center gap-1.5 hover:bg-[#E9DDC9]"
                          >
                            <Compass className="w-3.5 h-3.5 text-[#B89554]" />
                            <span>Dial</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveBookmark(bm.id)}
                            aria-label="Remove bookmark"
                            className="min-h-[38px] w-9 rounded-lg border border-[#C8AD88]/60 text-[#8A847A] hover:text-[#8A2E20] hover:border-[#8A2E20]/50 flex items-center justify-center"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {bm.story.sourceUrl && (
                        <a
                          href={bm.story.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-semibold text-[#55514B] hover:text-[#302D29] underline underline-offset-2 inline-flex items-center gap-1"
                        >
                          <span>Original article</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Listening History Tab */}
          {activeTab === 'history' && (
            <div className="space-y-4">
              {history.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <p className="font-serif text-base text-[#55514B]">
                    Your listening history is empty.
                  </p>
                  <p className="text-xs text-[#8A847A]">
                    Generated briefings appear here with their duration and topics.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-[#C8AD88]/35">
                  {history.map((item) => (
                    <li
                      key={item.id}
                      className="py-4 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <p className="text-xs font-mono text-[#8A847A] tabular-nums">
                          {new Date(item.date).toLocaleString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}{' '}
                          · {item.durationMinutes} min · {item.storyCount} stories
                          {item.isDemo ? ' · Sample Mode' : ''}
                        </p>
                        <h2 className="font-display text-lg font-bold text-[#302D29]">
                          {item.title}
                        </h2>
                        <p className="text-xs text-[#55514B]">
                          Topics: {item.topics.join(' · ')}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Past Conversations Tab */}
          {activeTab === 'conversations' && (
            <div className="space-y-4">
              {conversations.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <p className="font-serif text-base text-[#55514B]">
                    No saved questions or conversations yet.
                  </p>
                  <button
                    type="button"
                    onClick={onOpenAssistant}
                    className="brass-button text-[#2C1B10] text-xs font-semibold px-4 py-2 rounded-lg mt-2"
                  >
                    Ask Your Radio Host
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={onOpenAssistant}
                      className="text-xs font-semibold text-[#302D29] hover:text-[#B89554] underline underline-offset-4"
                    >
                      Continue Conversation in Assistant →
                    </button>
                  </div>
                  <ul className="divide-y divide-[#C8AD88]/35">
                    {conversations.map((msg) => (
                      <li key={msg.id} className="py-3.5 first:pt-0 last:pb-0 space-y-1.5">
                        <div className="flex items-center justify-between text-xs text-[#8A847A]">
                          <span className="font-semibold text-[#302D29]">
                            {msg.role === 'user' ? 'You asked' : 'Radio Host replied'}
                          </span>
                          <span className="font-mono tabular-nums">
                            {new Date(msg.timestamp).toLocaleTimeString('en-IN', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <p className="font-serif text-sm text-[#55514B] leading-relaxed">
                          {msg.content}
                        </p>
                        {msg.sources && msg.sources.length > 0 && (
                          <div className="flex flex-wrap gap-3 text-xs pt-1">
                            {msg.sources.slice(0, 3).map((src, i) => (
                              <a
                                key={i}
                                href={src.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[#55514B] hover:text-[#302D29] underline underline-offset-2 inline-flex items-center gap-1"
                              >
                                <span>{src.title}</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            ))}
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

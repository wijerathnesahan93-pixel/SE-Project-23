'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  Sparkles,
  Plus,
  MessageSquare,
  Trash2,
  Send,
  Bot,
  Copy,
  Check,
  GraduationCap,
  ArrowRight,
  Menu,
  X,
  Lock,
} from 'lucide-react';
import { StudentHeader, StudentProfile } from '@/components/student';
import { AiMessageRenderer } from '@/components/student/AiMessageRenderer';
import { fetchAPI } from '@/lib/api';
import { AuthUser, getStoredUser } from '@/lib/auth';

interface ConversationItem {
  id: string;
  title: string;
  subject_id: string | null;
  subject_name: string | null;
  subject_code: string | null;
  message_count: number;
  last_message: string | null;
  created_at: string;
  updated_at: string;
}

interface ChatMessage {
  id: string;
  sender: 'student' | 'assistant';
  content: string;
  created_at: string;
}

interface EnrolledSubject {
  id: string;
  name: string;
  code: string;
}

interface ConversationsListResponse {
  conversations: ConversationItem[];
  enrolledSubjects: EnrolledSubject[];
}

interface SuggestedPromptsResponse {
  suggestions: string[];
}

interface ConversationThreadResponse {
  conversation: ConversationItem;
  messages: ChatMessage[];
}

interface CreatedConversationResponse {
  id: string;
  title: string;
  subject_id: string | null;
  created_at: string;
  updated_at: string;
}

interface SendMessageResponse {
  userMessage: ChatMessage;
  assistantMessage: ChatMessage;
  conversationTitle?: string;
}

interface DeleteConversationResponse {
  deletedId: string;
}

export default function StudentAiAssistantPage() {
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [enrolledSubjects, setEnrolledSubjects] = useState<EnrolledSubject[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [suggestedPrompts, setSuggestedPrompts] = useState<string[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');

  const [inputPrompt, setInputPrompt] = useState('');
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [examLocked, setExamLocked] = useState(false);
  const [examLockMessage, setExamLockMessage] = useState<string>(
    'AI Learning Assistant is temporarily locked while you have an active MCQ assignment in progress.'
  );

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [student, setStudent] = useState<StudentProfile>({
    id: 'usr_student',
    firstName: 'Student',
    lastName: '',
    fullName: 'Student',
    email: 'student@lpf.lk',
    initials: 'ST',
    studentCode: 'LPF-ST',
  });

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, sending]);

  // Load user from local storage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const stored = getStoredUser();
      if (stored) {
        setStudent({
          id: stored.id,
          firstName: stored.firstName || 'Student',
          lastName: stored.lastName || '',
          fullName: `${stored.firstName || 'Student'} ${stored.lastName || ''}`.trim(),
          email: stored.email || 'student@lpf.lk',
          initials: `${(stored.firstName || 'S')[0]}${(stored.lastName || 'T')[0] || ''}`.toUpperCase(),
          studentCode: (stored as AuthUser & { classCode?: string }).classCode || `LPF-ST-${stored.id.substring(Math.max(0, stored.id.length - 4)).toUpperCase()}`,
        });
      }
    }

    loadInitialData();
  }, []);

  const loadInitialData = async () => {
    setLoadingConversations(true);
    try {
      // Fetch conversations & suggested prompts concurrently
      const [convRes, promptRes] = await Promise.all([
        fetchAPI<ConversationsListResponse>('/student/ai/conversations'),
        fetchAPI<SuggestedPromptsResponse>('/student/ai/suggested-prompts'),
      ]);

      if (
        convRes.error?.code === 'AI_SUSPENDED_DURING_EXAM' ||
        promptRes.error?.code === 'AI_SUSPENDED_DURING_EXAM'
      ) {
        setExamLocked(true);
        setExamLockMessage(
          convRes.error?.message ||
            promptRes.error?.message ||
            'AI Learning Assistant is temporarily locked while you have an active MCQ assignment in progress.'
        );
        return;
      }

      setExamLocked(false);

      if (promptRes.success && promptRes.data?.suggestions) {
        setSuggestedPrompts(promptRes.data.suggestions);
      }

      if (convRes.success && convRes.data) {
        const convList = convRes.data.conversations || [];
        setConversations(convList);
        setEnrolledSubjects(convRes.data.enrolledSubjects || []);

        if (convList.length > 0) {
          await selectConversation(convList[0].id);
        } else {
          // Auto create first study session if none exists
          await handleCreateNewSession();
        }
      }
    } catch (err) {
      console.error('Failed to load AI conversations:', err);
    } finally {
      setLoadingConversations(false);
    }
  };

  const selectConversation = async (convId: string) => {
    setActiveConvId(convId);
    setLoadingMessages(true);
    setMobileDrawerOpen(false);
    try {
      const res = await fetchAPI<ConversationThreadResponse>(`/student/ai/conversations/${convId}`);
      if (res.success && res.data) {
        setMessages(res.data.messages || []);
      }
    } catch (err) {
      console.error('Failed to load thread messages:', err);
    } finally {
      setLoadingMessages(false);
    }
  };

  const handleCreateNewSession = async (subjId?: string) => {
    try {
      const res = await fetchAPI<CreatedConversationResponse>('/student/ai/conversations', {
        method: 'POST',
        body: JSON.stringify({
          subjectId: subjId || (selectedSubjectId || null),
          title: 'New Study Session',
        }),
      });

      if (res.success && res.data) {
        const created = res.data;
        const matchedSubject = enrolledSubjects.find((s) => s.id === created.subject_id);
        const newConvItem: ConversationItem = {
          id: created.id,
          title: created.title,
          subject_id: created.subject_id,
          subject_name: matchedSubject?.name || null,
          subject_code: matchedSubject?.code || null,
          message_count: 0,
          last_message: null,
          created_at: created.created_at,
          updated_at: created.updated_at,
        };

        setConversations((prev) => [newConvItem, ...prev]);
        setActiveConvId(created.id);
        setMessages([]);
        return created.id as string;
      }
    } catch (err) {
      console.error('Failed to create new session:', err);
    }
    return null;
  };

  const handleDeleteConversation = async (convId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to delete this study session history?')) return;

    try {
      const res = await fetchAPI<DeleteConversationResponse>(`/student/ai/conversations/${convId}`, {
        method: 'DELETE',
      });
      if (res.success) {
        setConversations((prev) => prev.filter((c) => c.id !== convId));
        if (activeConvId === convId) {
          const remaining = conversations.filter((c) => c.id !== convId);
          if (remaining.length > 0) {
            selectConversation(remaining[0].id);
          } else {
            handleCreateNewSession();
          }
        }
      }
    } catch (err) {
      console.error('Failed to delete session:', err);
    }
  };

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputPrompt).trim();
    if (!text || sending) return;

    let targetConvId = activeConvId;
    if (!targetConvId) {
      targetConvId = await handleCreateNewSession();
      if (!targetConvId) return;
    }

    // Optimistically add user message
    const tempUserMsg: ChatMessage = {
      id: `temp_${Date.now()}`,
      sender: 'student',
      content: text,
      created_at: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, tempUserMsg]);
    setInputPrompt('');
    setSending(true);

    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }

    try {
      const res = await fetchAPI<SendMessageResponse>(`/student/ai/conversations/${targetConvId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ prompt: text }),
      });

      if (res.success && res.data) {
        const { userMessage, assistantMessage, conversationTitle } = res.data;

        setMessages((prev) => [
          ...prev.filter((m) => m.id !== tempUserMsg.id),
          userMessage,
          assistantMessage,
        ]);

        // Update conversation title if changed
        if (conversationTitle) {
          setConversations((prev) =>
            prev.map((c) =>
              c.id === targetConvId
                ? { ...c, title: conversationTitle, last_message: assistantMessage.content, message_count: c.message_count + 2 }
                : c
            )
          );
        }
      } else {
        if (res.error?.code === 'AI_SUSPENDED_DURING_EXAM') {
          setExamLocked(true);
          setExamLockMessage(
            res.error.message ||
              'AI Learning Assistant is temporarily locked while you have an active MCQ assignment in progress.'
          );
          return;
        }
        const errMsg = res.error?.message || 'AI Assistant could not generate a response.';
        const errorMsg: ChatMessage = {
          id: `err_${Date.now()}`,
          sender: 'assistant',
          content: `⚠️ ${errMsg}`,
          created_at: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, errorMsg]);
      }
    } catch (err: unknown) {
      console.error('Error sending message:', err);
      const errDetail = err instanceof Error ? err.message : 'Please check your connection and try again.';
      const errorMsg: ChatMessage = {
        id: `err_${Date.now()}`,
        sender: 'assistant',
        content: `⚠️ An error occurred while generating a response: ${errDetail}`,
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setSending(false);
    }
  };

  const handleCopy = (content: string, id: string) => {
    navigator.clipboard.writeText(content);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const activeConversation = conversations.find((c) => c.id === activeConvId);

  if (examLocked) {
    return (
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        <div className="shrink-0 z-20">
          <StudentHeader
            student={student}
            breadcrumbCurrent="AI Learning Assistant"
            breadcrumbParent={{ label: 'Home', href: '/student/home' }}
            searchPlaceholder="Locked during active MCQ..."
          />
        </div>
        <div className="flex-1 flex items-center justify-center p-6 bg-[#F8F9FC]">
          <div className="max-w-lg w-full bg-white rounded-3xl border border-rose-200 shadow-sm p-8 text-center space-y-5">
            <div className="w-16 h-16 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center mx-auto text-rose-600">
              <Lock size={28} />
            </div>
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                Assessment Integrity Lock Active
              </span>
              <h1 className="text-xl font-bold text-gray-900">
                AI Assistant Locked During Active MCQ
              </h1>
              <p className="text-sm text-gray-600 leading-relaxed">{examLockMessage}</p>
            </div>
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                href="/student/assignments"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#7655C9] hover:bg-[#603FB5] text-white text-xs font-bold transition-colors"
              >
                <span>Return to Assignments</span>
                <ArrowRight size={14} />
              </Link>
              <button
                type="button"
                onClick={() => loadInitialData()}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold transition-colors cursor-pointer"
              >
                Check Lock Status Again
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden">
      {/* Static Top Header (Never Scrolls) */}
      <div className="shrink-0 z-20">
        <StudentHeader
          student={student}
          breadcrumbCurrent="AI Learning Assistant"
          breadcrumbParent={{ label: 'Home', href: '/student/home' }}
          searchPlaceholder="Ask a question or search topics..."
        />
      </div>

      {/* Main Workspace Body */}
      <div className="flex-1 flex overflow-hidden min-h-0 bg-[#F8F9FC]">
        {/* Left Sidebar: Static Chat History (Never Scrolls with Messages) */}
        <aside className="hidden lg:flex w-80 bg-white border-r border-[#EAE7F0] flex-col shrink-0 h-full overflow-hidden select-none">
          {/* Header Action: New Study Session */}
          <div className="p-4 border-b border-[#EAE7F0] space-y-3">
            <button
              type="button"
              onClick={() => handleCreateNewSession()}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#7655C9] to-[#603FB5] text-white text-xs font-bold hover:opacity-95 transition-all shadow-xs cursor-pointer"
            >
              <Plus size={16} />
              <span>New Study Session</span>
            </button>

            {/* Subject Filter */}
            {enrolledSubjects.length > 0 && (
              <select
                value={selectedSubjectId}
                onChange={(e) => setSelectedSubjectId(e.target.value)}
                className="w-full px-3 py-2 bg-[#F8F9FC] border border-[#EAE7F0] rounded-xl text-xs font-semibold text-gray-700 focus:outline-none focus:border-[#7655C9] transition-all cursor-pointer"
              >
                <option value="">All Cambridge Subjects</option>
                {enrolledSubjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} - {s.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Conversations List */}
          <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
            <div className="px-2 pb-1 text-[11px] font-bold text-gray-400 uppercase tracking-wider">
              Recent Sessions
            </div>

            {loadingConversations ? (
              <div className="py-8 text-center text-xs text-gray-400">Loading sessions...</div>
            ) : conversations.length === 0 ? (
              <div className="py-8 text-center text-xs text-gray-400 px-4">
                No past sessions yet. Click &quot;New Study Session&quot; to begin!
              </div>
            ) : (
              conversations.map((conv) => {
                const isActive = conv.id === activeConvId;
                return (
                  <div
                    key={conv.id}
                    onClick={() => selectConversation(conv.id)}
                    className={`group relative flex items-start gap-3 p-3 rounded-xl transition-all cursor-pointer border ${
                      isActive
                        ? 'bg-[#F4F0FF] border-[#DDD4F4] text-[#7655C9]'
                        : 'bg-white border-transparent hover:bg-gray-50 text-gray-700'
                    }`}
                  >
                    <MessageSquare size={16} className={`mt-0.5 shrink-0 ${isActive ? 'text-[#7655C9]' : 'text-gray-400'}`} />
                    <div className="flex-1 min-w-0 pr-6">
                      <p className="text-xs font-bold truncate">{conv.title}</p>
                      {conv.subject_code && (
                        <span className="inline-block text-[10px] font-bold text-[#7655C9] bg-white border border-[#DDD4F4] px-1.5 py-0.2 rounded mt-1">
                          {conv.subject_code}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={(e) => handleDeleteConversation(conv.id, e)}
                      className="absolute right-2.5 top-3 p-1 rounded-md text-gray-400 opacity-0 group-hover:opacity-100 hover:text-rose-600 hover:bg-rose-50 transition-all"
                      title="Delete session"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          {/* Sidebar Footer Badge */}
          <div className="p-3 border-t border-[#EAE7F0] bg-[#FAF9FD] text-[11px] text-gray-500 flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-bold">
              <Sparkles size={14} className="text-[#7655C9]" />
              <span>Gemini 3.5 Flash</span>
            </span>
            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
              Active Tutor
            </span>
          </div>
        </aside>

        {/* Mobile Drawer Backdrop */}
        {mobileDrawerOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/50 lg:hidden"
            onClick={() => setMobileDrawerOpen(false)}
          />
        )}

        {/* Mobile Drawer */}
        <aside
          className={`fixed inset-y-0 left-0 z-50 w-72 bg-white flex flex-col transition-transform duration-300 lg:hidden shadow-2xl ${
            mobileDrawerOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="p-4 border-b border-[#EAE7F0] flex items-center justify-between">
            <span className="text-xs font-bold text-[#1F2937]">Study Sessions</span>
            <button
              onClick={() => setMobileDrawerOpen(false)}
              className="p-1 rounded-lg text-gray-400 hover:text-gray-700"
            >
              <X size={18} />
            </button>
          </div>
          <div className="p-3 border-b border-[#EAE7F0]">
            <button
              type="button"
              onClick={() => {
                handleCreateNewSession();
                setMobileDrawerOpen(false);
              }}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#7655C9] text-white text-xs font-bold"
            >
              <Plus size={16} />
              <span>New Study Session</span>
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-1">
            {conversations.map((conv) => (
              <div
                key={conv.id}
                onClick={() => selectConversation(conv.id)}
                className={`flex items-center justify-between p-3 rounded-xl text-xs font-bold ${
                  conv.id === activeConvId ? 'bg-[#F4F0FF] text-[#7655C9]' : 'text-gray-700'
                }`}
              >
                <span className="truncate">{conv.title}</span>
                <button
                  onClick={(e) => handleDeleteConversation(conv.id, e)}
                  className="p-1 text-gray-400 hover:text-rose-600"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        </aside>

        {/* Main Chat Viewport */}
        <main className="flex-1 flex flex-col min-w-0 h-full overflow-hidden bg-[#F8F9FC] relative">
          {/* Chat Header Banner (Static Title at top of chat - Never Scrolls) */}
          <div className="h-14 bg-white border-b border-[#EAE7F0] px-4 sm:px-6 flex items-center justify-between gap-3 shrink-0 z-10 shadow-2xs">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                className="lg:hidden p-1.5 text-gray-500 hover:text-gray-800 rounded-lg border border-[#EAE7F0]"
              >
                <Menu size={16} />
              </button>

              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#7655C9] to-[#5A3DA0] text-white flex items-center justify-center shadow-xs shrink-0">
                <Sparkles size={16} />
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-xs sm:text-sm font-extrabold text-[#1F2937] truncate">
                    {activeConversation?.title || 'Cambridge AI Learning Assistant'}
                  </h2>
                  <span className="hidden sm:inline-block text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                    Online • Socratic Mode
                  </span>
                </div>
                <p className="text-[11px] text-gray-400 truncate">
                  {activeConversation?.subject_name
                    ? `${activeConversation.subject_name} (${activeConversation.subject_code})`
                    : 'Cambridge International Academic Tutor'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-[#7655C9] bg-[#F4F0FF] px-2.5 py-1 rounded-lg border border-[#EAE7F0] hidden sm:block">
                Cambridge AS & A Level
              </span>
            </div>
          </div>

          {/* Message Stream (The ONLY vertically scrolling viewport) */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 min-h-0">
            {loadingMessages ? (
              <div className="flex flex-col items-center justify-center h-full text-center space-y-3">
                <div className="w-8 h-8 border-3 border-[#7655C9] border-t-transparent rounded-full animate-spin" />
                <p className="text-xs font-bold text-gray-500">Loading conversation history...</p>
              </div>
            ) : messages.length === 0 ? (
              /* Empty State / Welcome Screen */
              <div className="max-w-2xl mx-auto py-8 sm:py-12 text-center space-y-6">
                <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-[#7655C9] to-[#5A3DA0] text-white flex items-center justify-center mx-auto shadow-md">
                  <Bot size={32} />
                </div>

                <div className="space-y-2">
                  <h3 className="text-xl sm:text-2xl font-black text-[#1F2937] tracking-tight">
                    Welcome, {student.firstName}!
                  </h3>
                  <p className="text-xs sm:text-sm text-gray-500 max-w-md mx-auto leading-relaxed">
                    I am your Cambridge International AI Tutor. Ask me to break down complex syllabus concepts, guide you step-by-step through practice problems, or test your knowledge.
                  </p>
                </div>

                {/* Quick Topic Revision Chips */}
                {suggestedPrompts.length > 0 && (
                  <div className="space-y-3 pt-4">
                    <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                      Recommended Focus Topics & Practice Questions
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
                      {suggestedPrompts.map((promptText, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleSendMessage(promptText)}
                          className="p-3 bg-white hover:bg-[#F4F0FF] border border-[#EAE7F0] hover:border-[#DDD4F4] rounded-2xl text-xs font-semibold text-gray-700 hover:text-[#7655C9] transition-all shadow-2xs flex items-center justify-between gap-2 group text-left cursor-pointer"
                        >
                          <span className="line-clamp-2">{promptText}</span>
                          <ArrowRight size={14} className="shrink-0 text-gray-300 group-hover:text-[#7655C9] transition-colors" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* Chat Messages Feed */
              <div className="max-w-3xl mx-auto space-y-5">
                {messages.map((msg) => {
                  const isUser = msg.sender === 'student';

                  return (
                    <div
                      key={msg.id}
                      className={`flex items-start gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
                    >
                      {/* Avatar */}
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold shrink-0 shadow-2xs ${
                          isUser
                            ? 'bg-[#7655C9] text-white'
                            : 'bg-white border border-[#EAE7F0] text-[#7655C9]'
                        }`}
                      >
                        {isUser ? student.initials : <Bot size={16} />}
                      </div>

                      {/* Message Bubble Card */}
                      <div className={`max-w-[88%] sm:max-w-[82%] group relative ${isUser ? 'items-end' : 'items-start'}`}>
                        {isUser ? (
                          <div className="p-4 sm:p-4.5 rounded-2xl text-xs sm:text-sm leading-relaxed shadow-2xs bg-[#7655C9] text-white rounded-tr-xs font-medium">
                            {msg.content}
                          </div>
                        ) : (
                          <div className="p-5 sm:p-6 rounded-2xl rounded-tl-xs bg-white border border-[#EAE7F0] shadow-2xs space-y-3 transition-all hover:border-[#DDD4F4]">
                            {/* Assistant Card Header */}
                            <div className="flex items-center justify-between pb-2 mb-1 border-b border-gray-100 text-[11px] text-gray-400">
                              <div className="flex items-center gap-1.5 font-bold text-[#7655C9]">
                                <GraduationCap size={15} />
                                <span>Cambridge Academic Tutor</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleCopy(msg.content, msg.id)}
                                  className="flex items-center gap-1.5 text-gray-400 hover:text-[#7655C9] transition-colors cursor-pointer px-2 py-0.5 rounded-lg hover:bg-[#F4F0FF]"
                                  title="Copy answer"
                                >
                                  {copiedId === msg.id ? (
                                    <>
                                      <Check size={12} className="text-emerald-600" />
                                      <span className="text-emerald-600 font-bold">Copied</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy size={12} />
                                      <span>Copy</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>

                            {/* Rich Formatted Markdown Content */}
                            <AiMessageRenderer
                              content={msg.content}
                              onFollowUpClick={(prompt) => handleSendMessage(prompt)}
                            />

                            {/* Interactive Quick Follow-up Chips for Assistant */}
                            <div className="pt-2 mt-2 border-t border-gray-50 flex items-center gap-1.5 flex-wrap">
                              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mr-1">
                                Quick Follow-ups:
                              </span>
                              <button
                                type="button"
                                onClick={() => handleSendMessage("Can you give me a practical real-world example to illustrate this?")}
                                className="text-[11px] font-semibold text-[#7655C9] bg-[#F4F0FF] hover:bg-[#EDE8FB] border border-[#DDD4F4] px-2.5 py-1 rounded-lg transition-all cursor-pointer"
                              >
                                💡 Real-world Example
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSendMessage("Why is this topic important in Cambridge examinations? What do examiners look for?")}
                                className="text-[11px] font-semibold text-[#7655C9] bg-[#F4F0FF] hover:bg-[#EDE8FB] border border-[#DDD4F4] px-2.5 py-1 rounded-lg transition-all cursor-pointer"
                              >
                                📝 Exam Expectations
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSendMessage("Can you test me with 1 more quick Cambridge practice question on this?")}
                                className="text-[11px] font-semibold text-[#7655C9] bg-[#F4F0FF] hover:bg-[#EDE8FB] border border-[#DDD4F4] px-2.5 py-1 rounded-lg transition-all cursor-pointer"
                              >
                                🎯 Test My Knowledge
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {/* Sending / Generating Indicator */}
                {sending && (
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-xl bg-white border border-[#EAE7F0] text-[#7655C9] flex items-center justify-center shrink-0 shadow-2xs">
                      <Bot size={16} />
                    </div>
                    <div className="bg-white border border-[#EAE7F0] p-4 rounded-2xl rounded-tl-xs shadow-2xs flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-[#7655C9] animate-bounce" />
                      <div className="w-2 h-2 rounded-full bg-[#7655C9] animate-bounce [animation-delay:0.2s]" />
                      <div className="w-2 h-2 rounded-full bg-[#7655C9] animate-bounce [animation-delay:0.4s]" />
                      <span className="text-xs text-gray-400 font-semibold ml-2">
                        Formulating Cambridge tutor explanation...
                      </span>
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>
            )}
          </div>

          {/* Bottom Chat Input Bar (Static Pinned at Bottom) */}
          <div className="p-3 sm:p-4 bg-white border-t border-[#EAE7F0] shrink-0 z-10 shadow-2xs">
            <div className="max-w-3xl mx-auto">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendMessage();
                }}
                className="relative bg-[#F8F9FC] border border-[#EAE7F0] rounded-2xl focus-within:border-[#7655C9] focus-within:bg-white transition-all p-2 flex items-end gap-2 shadow-2xs"
              >
                <textarea
                  ref={textareaRef}
                  value={inputPrompt}
                  maxLength={4000}
                  onChange={(e) => {
                    setInputPrompt(e.target.value);
                    e.target.style.height = 'auto';
                    e.target.style.height = `${Math.min(e.target.scrollHeight, 160)}px`;
                  }}
                  onKeyDown={handleKeyDown}
                  placeholder="Ask a Cambridge question (e.g., 'Explain two's complement binary subtraction with an example')..."
                  rows={1}
                  disabled={sending}
                  className="flex-1 bg-transparent border-none text-xs sm:text-sm text-[#1F2937] placeholder-gray-400 focus:outline-none resize-none px-2 py-1 max-h-40"
                />

                <button
                  type="submit"
                  disabled={!inputPrompt.trim() || sending}
                  className={`p-2.5 rounded-xl transition-all cursor-pointer shrink-0 ${
                    inputPrompt.trim() && !sending
                      ? 'bg-[var(--brand-primary,#7655C9)] text-white hover:bg-[#6344B5] shadow-xs'
                      : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                  }`}
                  title="Send prompt"
                >
                  <Send size={16} />
                </button>
              </form>

              <div className="flex items-center justify-between text-[10px] text-gray-400 mt-2 px-1">
                <span>LPF IntelliLearn Cambridge AI Assistant • Answers are verified against the official CAIE syllabus.</span>
                <span className={inputPrompt.length > 3600 ? 'text-amber-600 font-bold' : ''}>
                  {inputPrompt.length}/4000
                </span>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

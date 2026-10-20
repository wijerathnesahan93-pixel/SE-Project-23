'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Sparkles,
  ArrowLeft,
  Send,
  Bot,
  User,
  HelpCircle,
  ShieldAlert,
  BookOpen,
  CheckCircle2,
  XCircle,
  Languages,
  RotateCcw,
  AlertTriangle,
} from 'lucide-react';
import { fetchAPI } from '../../../lib/api';
import { AIChatResponse, AIPracticeQuestion } from '@lpf/shared';

interface ChatMessage {
  id: string;
  sender: 'student' | 'assistant';
  content: string;
  time: string;
  language?: 'en' | 'si' | 'singlish';
  materialsReferenced?: string[];
  practiceQuestions?: AIPracticeQuestion[];
}

function AIAssistantContent() {
  const searchParams = useSearchParams();
  const initialPrompt = searchParams.get('prompt') || '';

  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-1',
      sender: 'assistant',
      content:
        'Ayubowan Sahan! 👋 I am your LPF AI Learning Assistant. You can ask me academic questions in English, සිංහල, or Singlish (e.g., "Mata physics assignment eke mistake explain krnn"). How can I support your studies today?',
      time: 'Just now',
    },
  ]);
  const [isTyping, setIsTyping] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState('All Enrolled Subjects');

  // Strict Lockout State (US-066)
  const [isLockedOut, setIsLockedOut] = useState(false);
  const [lockoutReason, setLockoutReason] = useState<string | null>(null);

  // User answers to in-chat practice questions
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});

  // Verify lockout status on mount
  useEffect(() => {
    checkLockout();
  }, []);

  const checkLockout = async () => {
    try {
      const res = await fetchAPI<{ isLockedOut: boolean; reason?: string }>('/ai/lockout-status/student-sahan-001');
      if (res.success && res.data) {
        setIsLockedOut(res.data.isLockedOut);
        setLockoutReason(res.data.reason || null);
      }
    } catch {
      // offline fallback
    }
  };

  // Toggle lockout for evaluation demonstration
  const handleToggleLockoutDemo = async () => {
    try {
      const res = await fetchAPI<{ isLockedOut: boolean }>('/ai/toggle-lockout-demo', {
        method: 'POST',
        body: JSON.stringify({ studentId: 'student-sahan-001' }),
      });
      if (res.success && res.data) {
        setIsLockedOut(res.data.isLockedOut);
        setLockoutReason(
          res.data.isLockedOut
            ? 'Active MCQ Assessment In Progress: Physics Unit 03 Newton Laws. AI Assistant is strictly disabled.'
            : null
        );
      }
    } catch (e) {
      console.error(e);
    }
  };

  // If redirected with a prompt from dashboard preview card
  useEffect(() => {
    if (initialPrompt && messages.length === 1 && !isLockedOut) {
      handleSendMessage(initialPrompt);
    }
  }, [initialPrompt, isLockedOut]);

  const handleSendMessage = async (textToSend?: string) => {
    const text = textToSend || input;
    if (!text.trim() || isLockedOut) return;

    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      sender: 'student',
      content: text,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    try {
      const res = await fetchAPI<AIChatResponse>('/ai/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: text,
          subjectId: selectedSubject === 'All Enrolled Subjects' ? undefined : selectedSubject,
        }),
      });

      if (res.success && res.data) {
        if (res.data.isLockedOut) {
          setIsLockedOut(true);
          setLockoutReason(res.data.lockoutReason || 'Active exam in progress.');
        }

        const botMsg: ChatMessage = {
          id: `bot-${Date.now()}`,
          sender: 'assistant',
          content: res.data.reply,
          language: res.data.detectedLanguage,
          materialsReferenced: res.data.materialsReferenced,
          practiceQuestions: res.data.practiceQuestions,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };

        setMessages((prev) => [...prev, botMsg]);
      } else {
        // Fallback friendly message
        setMessages((prev) => [
          ...prev,
          {
            id: `bot-${Date.now()}`,
            sender: 'assistant',
            content: `I reviewed your query regarding "${text}". Based on your course curriculum, please ensure you review your authorized teacher notes. Would you like practice questions on this topic?`,
            time: 'Just now',
          },
        ]);
      }
    } catch {
      // Fallback response
      setMessages((prev) => [
        ...prev,
        {
          id: `bot-${Date.now()}`,
          sender: 'assistant',
          content: 'Here is an explanation based on your teacher notes for ' + selectedSubject + '. Practice questions remain in chat and never affect formal marks.',
          time: 'Just now',
        },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleQuizSelect = (questionId: string, optionIndex: number) => {
    setQuizAnswers((prev) => ({
      ...prev,
      [questionId]: optionIndex,
    }));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: '#F7F6FA' }}>
      {/* Top Header */}
      <header
        style={{
          height: '70px',
          background: '#fff',
          borderBottom: '1px solid #eae7f0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 28px',
          position: 'sticky',
          top: 0,
          zIndex: 30,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <Link
            href="/student"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              color: '#777386',
              textDecoration: 'none',
              fontSize: '13px',
              fontWeight: 600,
            }}
          >
            <ArrowLeft size={16} />
            <span>Back to Dashboard</span>
          </Link>
          <span style={{ color: '#eae7f0' }}>|</span>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '10px',
                background: '#7655C9',
                display: 'grid',
                placeItems: 'center',
                color: '#fff',
                boxShadow: '0 4px 10px rgba(118, 85, 201, 0.2)',
              }}
            >
              <Sparkles size={18} />
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: '14.5px', color: '#282332' }}>
                Student AI Learning Assistant
              </div>
              <div
                style={{
                  fontSize: '11px',
                  color: isLockedOut ? '#D95364' : '#25855A',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px',
                  fontWeight: 600,
                }}
              >
                <span
                  style={{
                    width: '6px',
                    height: '6px',
                    borderRadius: '50%',
                    background: isLockedOut ? '#D95364' : '#25855A',
                  }}
                />
                <span>{isLockedOut ? 'Locked Out (Active MCQ Attempt)' : 'Online • English, සිංහල, Singlish'}</span>
              </div>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {/* Demonstration Mode Lockout Toggle */}
          <button
            onClick={handleToggleLockoutDemo}
            style={{
              border: `1px solid ${isLockedOut ? '#25855A' : '#D95364'}`,
              background: isLockedOut ? '#EAF5EE' : '#FCECEF',
              color: isLockedOut ? '#25855A' : '#D95364',
              borderRadius: '8px',
              padding: '6px 12px',
              fontSize: '11px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
            title="Toggle active MCQ exam lockout rule (US-066)"
          >
            <ShieldAlert size={14} />
            <span>{isLockedOut ? 'Resume AI (End Exam Demo)' : 'Simulate MCQ Exam Lockout'}</span>
          </button>

          {/* Subject Context Selector */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '12px', color: '#777386' }}>Context:</span>
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              disabled={isLockedOut}
              style={{
                padding: '6px 12px',
                borderRadius: '8px',
                border: '1px solid #eae7f0',
                background: '#fff',
                fontSize: '12px',
                color: '#282332',
                fontWeight: 600,
                outline: 'none',
                cursor: 'pointer',
              }}
            >
              <option>All Enrolled Subjects</option>
              <option>Physics</option>
              <option>Chemistry</option>
              <option>Mathematics</option>
              <option>Biology</option>
            </select>
          </div>
        </div>
      </header>

      {/* Notice Banner */}
      <div
        style={{
          background: isLockedOut ? '#FCECEF' : '#F0EBFA',
          borderBottom: `1px solid ${isLockedOut ? '#F5CCD2' : '#ebdffc'}`,
          padding: '8px 28px',
          fontSize: '12px',
          color: isLockedOut ? '#D95364' : '#6543B5',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {isLockedOut ? <AlertTriangle size={15} /> : <HelpCircle size={15} />}
          <span>
            {isLockedOut
              ? 'US-066 Academic Integrity Rule: AI assistant is completely disabled during active MCQ exam attempts.'
              : 'Grounded in teacher-approved learning materials (RAG). In-chat practice questions never affect official grades.'}
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: '#777386' }}>
          <Languages size={14} color="#7655C9" />
          <span>Natural Language: English • සිංහල • Singlish</span>
        </div>
      </div>

      {/* Messages Scroll Area */}
      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '24px 28px',
          display: 'flex',
          flexDirection: 'column',
          gap: '18px',
          maxWidth: '920px',
          width: '100%',
          margin: '0 auto',
        }}
      >
        {isLockedOut && (
          <div
            style={{
              background: '#FFF0F2',
              border: '1px solid #F5CCD2',
              borderRadius: '14px',
              padding: '20px',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <div
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '50%',
                background: '#FCECEF',
                display: 'grid',
                placeItems: 'center',
                color: '#D95364',
              }}
            >
              <ShieldAlert size={24} />
            </div>
            <strong style={{ fontSize: '14px', color: '#A82A3A' }}>AI Assistant Strictly Locked Out</strong>
            <p style={{ margin: 0, fontSize: '12.5px', color: '#777386', maxWidth: '580px', lineHeight: 1.5 }}>
              You currently have an active MCQ assessment attempt in progress. Under LPF IntelliLearn academic integrity
              protocols (US-066), AI support is automatically suspended until your assessment is submitted.
            </p>
          </div>
        )}

        {messages.map((m) => (
          <div
            key={m.id}
            style={{
              display: 'flex',
              gap: '12px',
              alignSelf: m.sender === 'student' ? 'flex-end' : 'flex-start',
              maxWidth: '85%',
            }}
          >
            {m.sender === 'assistant' && (
              <div
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '50%',
                  background: '#7655C9',
                  display: 'grid',
                  placeItems: 'center',
                  color: '#fff',
                  flexShrink: 0,
                  boxShadow: '0 2px 8px rgba(118, 85, 201, 0.25)',
                }}
              >
                <Bot size={18} />
              </div>
            )}

            <div
              style={{
                background: m.sender === 'student' ? '#7655C9' : '#fff',
                color: m.sender === 'student' ? '#fff' : '#282332',
                borderRadius: '16px',
                padding: '14px 18px',
                border: m.sender === 'student' ? 'none' : '1px solid #eae7f0',
                boxShadow: m.sender === 'assistant' ? '0 3px 12px rgba(40, 29, 71, 0.04)' : 'none',
                lineHeight: 1.6,
                fontSize: '13.5px',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}
            >
              <div style={{ whiteSpace: 'pre-wrap' }}>{m.content}</div>

              {/* Teacher Learning Materials RAG Reference Badge */}
              {m.materialsReferenced && m.materialsReferenced.length > 0 && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '6px 10px',
                    borderRadius: '8px',
                    background: '#F0EBFA',
                    fontSize: '11px',
                    color: '#6543B5',
                    marginTop: '4px',
                  }}
                >
                  <BookOpen size={13} />
                  <span>
                    <strong>Teacher Reference:</strong> {m.materialsReferenced.join(', ')}
                  </span>
                </div>
              )}

              {/* Interactive In-Chat Practice Quiz (US-067) */}
              {m.practiceQuestions && m.practiceQuestions.length > 0 && (
                <div
                  style={{
                    marginTop: '8px',
                    padding: '12px',
                    borderRadius: '12px',
                    background: '#FAF9FD',
                    border: '1px solid #ebdffc',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: '11px',
                      color: '#7655C9',
                      fontWeight: 700,
                    }}
                  >
                    <span>In-Chat Self-Check Practice Quiz</span>
                    <span style={{ fontSize: '10px', color: '#9691a5', fontWeight: 500 }}>
                      Does not affect formal grades
                    </span>
                  </div>

                  {m.practiceQuestions.map((q, qIndex) => {
                    const selected = quizAnswers[q.id];
                    const hasAnswered = selected !== undefined;
                    const isCorrect = selected === q.correctIndex;

                    return (
                      <div
                        key={q.id}
                        style={{
                          background: '#fff',
                          padding: '12px',
                          borderRadius: '10px',
                          border: '1px solid #eae7f0',
                        }}
                      >
                        <div style={{ fontWeight: 700, fontSize: '12.5px', color: '#282332', marginBottom: '8px' }}>
                          {qIndex + 1}. {q.question}
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          {q.options.map((opt, optIndex) => {
                            let optionBg = '#F7F6FA';
                            let optionBorder = '#eae7f0';
                            let optionColor = '#282332';

                            if (hasAnswered) {
                              if (optIndex === q.correctIndex) {
                                optionBg = '#EAF5EE';
                                optionBorder = '#25855A';
                                optionColor = '#25855A';
                              } else if (optIndex === selected) {
                                optionBg = '#FCECEF';
                                optionBorder = '#D95364';
                                optionColor = '#D95364';
                              }
                            }

                            return (
                              <button
                                key={optIndex}
                                onClick={() => handleQuizSelect(q.id, optIndex)}
                                disabled={hasAnswered}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  padding: '8px 12px',
                                  borderRadius: '8px',
                                  border: `1px solid ${optionBorder}`,
                                  background: optionBg,
                                  color: optionColor,
                                  fontSize: '12px',
                                  textAlign: 'left',
                                  cursor: hasAnswered ? 'default' : 'pointer',
                                  transition: 'all 0.15s ease',
                                }}
                              >
                                <span>{opt}</span>
                                {hasAnswered && optIndex === q.correctIndex && (
                                  <CheckCircle2 size={14} color="#25855A" />
                                )}
                                {hasAnswered && optIndex === selected && optIndex !== q.correctIndex && (
                                  <XCircle size={14} color="#D95364" />
                                )}
                              </button>
                            );
                          })}
                        </div>

                        {hasAnswered && (
                          <div
                            style={{
                              marginTop: '8px',
                              padding: '8px 10px',
                              borderRadius: '6px',
                              background: isCorrect ? '#EAF5EE' : '#FFF3E4',
                              fontSize: '11.5px',
                              color: isCorrect ? '#25855A' : '#C88724',
                            }}
                          >
                            <strong>{isCorrect ? 'Correct! ' : 'Explanation: '}</strong>
                            {q.explanation}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <div
                style={{
                  fontSize: '10px',
                  opacity: 0.7,
                  marginTop: '2px',
                  textAlign: 'right',
                }}
              >
                {m.time}
              </div>
            </div>

            {m.sender === 'student' && (
              <div
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '50%',
                  background: '#eae7f0',
                  display: 'grid',
                  placeItems: 'center',
                  color: '#615b70',
                  flexShrink: 0,
                  fontWeight: 700,
                  fontSize: '13px',
                }}
              >
                SN
              </div>
            )}
          </div>
        ))}

        {isTyping && (
          <div style={{ display: 'flex', gap: '12px', alignSelf: 'flex-start' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '50%',
                background: '#7655C9',
                display: 'grid',
                placeItems: 'center',
                color: '#fff',
              }}
            >
              <Bot size={18} />
            </div>
            <div
              style={{
                background: '#fff',
                borderRadius: '16px',
                padding: '12px 18px',
                border: '1px solid #eae7f0',
                color: '#777386',
                fontSize: '12.5px',
                fontStyle: 'italic',
                boxShadow: '0 2px 8px rgba(0,0,0,0.03)',
              }}
            >
              Reviewing authorized learning materials & synthesizing answer...
            </div>
          </div>
        )}
      </div>

      {/* Input Bar */}
      <footer style={{ padding: '16px 28px', background: '#fff', borderTop: '1px solid #eae7f0' }}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage();
          }}
          style={{ maxWidth: '920px', margin: '0 auto', display: 'flex', gap: '12px' }}
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isLockedOut || isTyping}
            placeholder={
              isLockedOut
                ? 'AI Assistant disabled during active assessment...'
                : 'Ask anything in English, සිංහලෙන්, or Singlish (e.g. "Newton ge 1st law explain krnn")...'
            }
            style={{
              flex: 1,
              padding: '14px 18px',
              borderRadius: '12px',
              border: '1px solid #eae7f0',
              background: isLockedOut ? '#FCECEF' : '#F7F6FA',
              fontSize: '13.5px',
              outline: 'none',
              cursor: isLockedOut ? 'not-allowed' : 'text',
            }}
          />
          <button
            type="submit"
            disabled={!input.trim() || isTyping || isLockedOut}
            style={{
              background: isLockedOut ? '#c6c0d2' : '#7655C9',
              color: '#fff',
              border: 'none',
              borderRadius: '12px',
              padding: '0 24px',
              cursor: isLockedOut || !input.trim() ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontWeight: 700,
              fontSize: '13.5px',
              transition: 'background 0.15s ease',
            }}
          >
            <span>Send</span>
            <Send size={16} />
          </button>
        </form>
      </footer>
    </div>
  );
}

export default function AIAssistantScreen() {
  return (
    <Suspense fallback={<div style={{ padding: '32px', textAlign: 'center' }}>Loading AI Assistant...</div>}>
      <AIAssistantContent />
    </Suspense>
  );
}

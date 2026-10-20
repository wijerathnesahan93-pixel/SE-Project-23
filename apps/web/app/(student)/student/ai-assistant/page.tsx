'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Sparkles, ArrowLeft, Send, Bot, User, HelpCircle, ShieldAlert } from 'lucide-react';

interface ChatMessage {
  id: string;
  sender: 'student' | 'assistant';
  content: string;
  time: string;
}

export default function AIAssistantScreen() {
  const searchParams = useSearchParams();
  const initialPrompt = searchParams.get('prompt') || '';

  const [input, setInput] = useState(initialPrompt);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: '1',
      sender: 'assistant',
      content: 'Ayubowan Sahan! 👋 I am your LPF AI Learning Assistant. You can ask me academic questions in English, සිංහල, or Singlish (e.g., "Mata physics assignment eke mistake explain krnn"). How can I support your studies today?',
      time: 'Just now',
    },
  ]);
  const [isTyping, setIsTyping] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState('All Enrolled Subjects');

  useEffect(() => {
    if (initialPrompt && messages.length === 1) {
      handleSendMessage(initialPrompt);
    }
  }, [initialPrompt]);

  const handleSendMessage = (textToSend?: string) => {
    const text = textToSend || input;
    if (!text.trim()) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      sender: 'student',
      content: text,
      time: 'Just now',
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    // Mock response demonstration matching the backend RAG flow
    setTimeout(() => {
      let reply = `Here is an explanation based on your teacher's authorized learning materials for ${selectedSubject}:`;
      
      if (text.toLowerCase().includes('weak') || text.toLowerCase().includes('chemistry')) {
        reply = 'Looking at your performance analytics, your Chemical Bonding score is currently 42.0% (Weak). Focus on ionic vs covalent bonds. In ionic bonding, electrons are transferred between metals and non-metals (e.g., NaCl), while covalent bonding involves sharing electron pairs. Would you like a 3-question practice quiz in this chat? (Note: practice questions will not affect your official marks).';
      } else if (text.toLowerCase().includes('newton') || text.toLowerCase().includes('physics')) {
        reply = "Newton's First Law (Law of Inertia) states that an object at rest remains at rest, and an object in motion continues in motion with constant velocity, unless acted upon by a net external force (F_net = 0).";
      } else {
        reply = `I have reviewed your learning materials. ${text} relates to your current curriculum. Would you like a simpler breakdown, an everyday example, or practice questions?`;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          sender: 'assistant',
          content: reply,
          time: 'Just now',
        },
      ]);
      setIsTyping(false);
    }, 1200);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: '#F7F6FA' }}>
      {/* Top Header */}
      <header style={{ height: '70px', background: '#fff', borderBottom: '1px solid #eae7f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 28px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <Link href="/student" style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#777386', textDecoration: 'none', fontSize: '13px', fontWeight: 600 }}>
            <ArrowLeft size={16} />
            <span>Back to Dashboard</span>
          </Link>
          <span style={{ color: '#eae7f0' }}>|</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#7655C9', display: 'grid', placeItems: 'center', color: '#fff' }}>
              <Sparkles size={18} />
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: '14px', color: '#282332' }}>Student AI Learning Assistant</div>
              <div style={{ fontSize: '11px', color: '#25855A', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#25855A' }} />
                <span>Ready • English, සිංහල, Singlish</span>
              </div>
            </div>
          </div>
        </div>

        {/* Subject Context Selector */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span style={{ fontSize: '12px', color: '#777386' }}>Curriculum Context:</span>
          <select
            value={selectedSubject}
            onChange={(e) => setSelectedSubject(e.target.value)}
            style={{ padding: '6px 12px', borderRadius: '8px', border: '1px solid #eae7f0', background: '#fff', fontSize: '12px', color: '#282332', fontWeight: 600, outline: 'none' }}
          >
            <option>All Enrolled Subjects</option>
            <option>Physics</option>
            <option>Chemistry</option>
            <option>Mathematics</option>
            <option>Biology</option>
          </select>
        </div>
      </header>

      {/* Notice Banner */}
      <div style={{ background: '#F0EBFA', borderBottom: '1px solid #ebdffc', padding: '8px 28px', fontSize: '12px', color: '#6543B5', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <HelpCircle size={14} />
          <span>Responses are grounded in your teacher-uploaded materials. Practice questions generated here do not affect your formal grades.</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: '#777386' }}>
          <ShieldAlert size={13} color="#C88724" />
          <span>Locked during active MCQ assessments</span>
        </div>
      </div>

      {/* Messages Scroll Area */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: '16px', maxWidth: '900px', width: '100%', margin: '0 auto' }}>
        {messages.map((m) => (
          <div
            key={m.id}
            style={{
              display: 'flex',
              gap: '12px',
              alignSelf: m.sender === 'student' ? 'flex-end' : 'flex-start',
              maxWidth: '80%',
            }}
          >
            {m.sender === 'assistant' && (
              <div style={{ width: '34px', height: '34px', borderRadius: '50%', background: '#7655C9', display: 'grid', placeItems: 'center', color: '#fff', flexShrink: 0 }}>
                <Bot size={18} />
              </div>
            )}
            <div
              style={{
                background: m.sender === 'student' ? '#7655C9' : '#fff',
                color: m.sender === 'student' ? '#fff' : '#282332',
                borderRadius: '14px',
                padding: '14px 18px',
                border: m.sender === 'student' ? 'none' : '1px solid #eae7f0',
                boxShadow: m.sender === 'assistant' ? '0 2px 8px rgba(0,0,0,0.04)' : 'none',
                lineHeight: 1.6,
                fontSize: '13.5px',
              }}
            >
              {m.content}
              <div style={{ fontSize: '10px', opacity: 0.7, marginTop: '6px', textAlign: 'right' }}>{m.time}</div>
            </div>
            {m.sender === 'student' && (
              <div style={{ width: '34px', height: '34px', borderRadius: '50%', background: '#eae7f0', display: 'grid', placeItems: 'center', color: '#615b70', flexShrink: 0 }}>
                <User size={18} />
              </div>
            )}
          </div>
        ))}

        {isTyping && (
          <div style={{ display: 'flex', gap: '12px', alignSelf: 'flex-start' }}>
            <div style={{ width: '34px', height: '34px', borderRadius: '50%', background: '#7655C9', display: 'grid', placeItems: 'center', color: '#fff' }}>
              <Bot size={18} />
            </div>
            <div style={{ background: '#fff', borderRadius: '14px', padding: '12px 18px', border: '1px solid #eae7f0', color: '#777386', fontSize: '12px', fontStyle: 'italic' }}>
              AI Assistant is thinking...
            </div>
          </div>
        )}
      </div>

      {/* Input Bar */}
      <footer style={{ padding: '18px 28px', background: '#fff', borderTop: '1px solid #eae7f0' }}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage();
          }}
          style={{ maxWidth: '900px', margin: '0 auto', display: 'flex', gap: '12px' }}
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask anything about your enrolled subjects (e.g. In English, සිංහලෙන්, or Singlish)..."
            style={{ flex: 1, padding: '14px 18px', borderRadius: '12px', border: '1px solid #eae7f0', background: '#F7F6FA', fontSize: '13.5px', outline: 'none' }}
          />
          <button
            type="submit"
            disabled={!input.trim() || isTyping}
            style={{ background: '#7655C9', color: '#fff', border: 'none', borderRadius: '12px', padding: '0 24px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600, fontSize: '14px' }}
          >
            <span>Send</span>
            <Send size={16} />
          </button>
        </form>
      </footer>
    </div>
  );
}

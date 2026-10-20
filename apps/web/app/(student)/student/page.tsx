'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  GraduationCap,
  BookOpen,
  FileText,
  TrendingUp,
  CalendarCheck,
  Award,
  Sparkles,
  Bell,
  Search,
  ArrowRight,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ChevronRight,
} from 'lucide-react';

export default function StudentDashboardPage() {
  const router = useRouter();
  const [showNotifications, setShowNotifications] = useState(false);

  const notifications = [
    { id: '1', title: 'New MCQ Assignment', desc: 'Physics - Newton Laws published', time: '10m ago' },
    { id: '2', title: 'Attendance Marked', desc: 'Present via RFID at 07:45 AM', time: '2h ago' },
    { id: '3', title: 'Term Report Released', desc: 'Term 1 Academic Report is available', time: '1d ago' },
  ];

  const suggestedPrompts = [
    'Help me revise my weak topics in Chemistry',
    'Explain my mistakes in Physics Assignment 01',
    'Give me a summary of cell division',
  ];

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#F7F6FA' }}>
      {/* Sidebar */}
      <aside style={{ width: '240px', background: '#fff', borderRight: '1px solid #eae7f0', padding: '24px 16px', display: 'flex', flexDirection: 'column', gap: '8px', position: 'sticky', top: 0, height: '100vh' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '0 8px 24px', borderBottom: '1px solid #f0edf5' }}>
          <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: '#7655C9', color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: '16px' }}>
            LPF
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: '15px', color: '#282332' }}>IntelliLearn</div>
            <div style={{ fontSize: '11px', color: '#777386' }}>Student Portal</div>
          </div>
        </div>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '16px', flex: 1 }}>
          <Link href="/student" style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 12px', borderRadius: '8px', background: '#F0EBFA', color: '#7655C9', fontWeight: 600, textDecoration: 'none', fontSize: '13px' }}>
            <BookOpen size={18} />
            <span>Dashboard</span>
          </Link>

          <Link href="/student" style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 12px', borderRadius: '8px', color: '#615b70', textDecoration: 'none', fontSize: '13px' }}>
            <FileText size={18} />
            <span>Assignments</span>
          </Link>

          <Link href="/student" style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 12px', borderRadius: '8px', color: '#615b70', textDecoration: 'none', fontSize: '13px' }}>
            <TrendingUp size={18} />
            <span>Topic Performance</span>
          </Link>

          <Link href="/student" style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 12px', borderRadius: '8px', color: '#615b70', textDecoration: 'none', fontSize: '13px' }}>
            <CalendarCheck size={18} />
            <span>Attendance</span>
          </Link>

          <Link href="/student" style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 12px', borderRadius: '8px', color: '#615b70', textDecoration: 'none', fontSize: '13px' }}>
            <Award size={18} />
            <span>Term Reports</span>
          </Link>

          {/* Dedicated AI Assistant Link */}
          <Link href="/student/ai-assistant" style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 12px', borderRadius: '8px', color: '#7655C9', background: '#faf8fe', border: '1px solid #ebdffc', textDecoration: 'none', fontSize: '13px', marginTop: '12px', fontWeight: 600 }}>
            <Sparkles size={18} color="#7655C9" />
            <span>AI Learning Assistant</span>
          </Link>
        </nav>

        <Link href="/" style={{ fontSize: '12px', color: '#777386', textDecoration: 'none', padding: '8px' }}>
          ← Back to Role Switcher
        </Link>
      </aside>

      {/* Main Content Area */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        {/* Top Navbar */}
        <header style={{ height: '72px', background: '#fff', borderBottom: '1px solid #eae7f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 32px', position: 'sticky', top: 0, zIndex: 30 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', background: '#F7F6FA', padding: '8px 16px', borderRadius: '10px', width: '320px', border: '1px solid #eae7f0' }}>
            <Search size={16} color="#9691a5" />
            <input placeholder="Search subjects, assignments, materials..." style={{ border: 'none', background: 'transparent', outline: 'none', width: '100%', fontSize: '13px' }} />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
            {/* Notification Bell with Dropdown Popover */}
            <div style={{ position: 'relative' }}>
              <button onClick={() => setShowNotifications(!showNotifications)} style={{ width: '40px', height: '40px', borderRadius: '10px', border: '1px solid #eae7f0', background: '#fff', display: 'grid', placeItems: 'center', cursor: 'pointer', position: 'relative' }}>
                <Bell size={18} color="#615b70" />
                <span style={{ position: 'absolute', top: '8px', right: '8px', width: '8px', height: '8px', borderRadius: '50%', background: '#D95364' }} />
              </button>

              {showNotifications && (
                <div style={{ position: 'absolute', top: '48px', right: 0, width: '320px', background: '#fff', borderRadius: '14px', border: '1px solid #eae7f0', boxShadow: '0 16px 42px rgba(40, 29, 71, 0.13)', padding: '16px', zIndex: 50 }}>
                  <div style={{ fontWeight: 700, fontSize: '14px', marginBottom: '12px', color: '#282332' }}>Notifications</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {notifications.map((n) => (
                      <div key={n.id} style={{ padding: '8px', borderRadius: '8px', background: '#F7F6FA', fontSize: '12px' }}>
                        <div style={{ fontWeight: 600, color: '#282332' }}>{n.title}</div>
                        <div style={{ color: '#777386' }}>{n.desc}</div>
                        <div style={{ fontSize: '10px', color: '#9691a5', marginTop: '4px' }}>{n.time}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Avatar */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ width: '38px', height: '38px', borderRadius: '50%', background: '#7655C9', color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: '14px' }}>
                SN
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '13px', color: '#282332' }}>Sahan Navoda</div>
                <div style={{ fontSize: '11px', color: '#777386' }}>Grade 10 - Group A</div>
              </div>
            </div>
          </div>
        </header>

        {/* Dashboard Body */}
        <main style={{ padding: '32px', maxWidth: '1200px', display: 'flex', flexDirection: 'column', gap: '28px' }}>
          {/* Welcome Banner */}
          <div>
            <h2 style={{ fontSize: '24px', fontWeight: 800, color: '#282332', margin: '0 0 6px 0' }}>Welcome back, Sahan! 👋</h2>
            <p style={{ margin: 0, color: '#777386', fontSize: '14px' }}>Here is your academic overview and pending coursework for this term.</p>
          </div>

          {/* AI Learning Assistant Preview Card (Redirection to /student/ai-assistant) */}
          <div style={{ background: 'linear-gradient(135deg, #7655C9 0%, #5833B5 100%)', borderRadius: '16px', padding: '24px', color: '#fff', display: 'flex', flexDirection: 'column', gap: '16px', boxShadow: '0 8px 24px rgba(118, 85, 201, 0.2)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Sparkles size={22} color="#FCECEF" />
                <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 700 }}>Student AI Learning Assistant</h3>
              </div>
              <button
                onClick={() => router.push('/student/ai-assistant')}
                style={{ background: '#fff', color: '#7655C9', border: 'none', borderRadius: '8px', padding: '8px 16px', fontWeight: 700, fontSize: '13px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                <span>Open Assistant Screen</span>
                <ArrowRight size={14} />
              </button>
            </div>
            <p style={{ margin: 0, fontSize: '13px', opacity: 0.9 }}>
              Ask questions across your enrolled subjects in English, සිංහල, or Singlish. Practice questions remain in chat and never affect your official marks.
            </p>

            {/* Suggested Prompt Chips */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
              {suggestedPrompts.map((prompt, i) => (
                <button
                  key={i}
                  onClick={() => router.push(`/student/ai-assistant?prompt=${encodeURIComponent(prompt)}`)}
                  style={{ background: 'rgba(255, 255, 255, 0.15)', border: '1px solid rgba(255, 255, 255, 0.3)', borderRadius: '20px', padding: '6px 14px', color: '#fff', fontSize: '12px', cursor: 'pointer', transition: 'all 0.2s' }}
                >
                  "{prompt}" →
                </button>
              ))}
            </div>
          </div>

          {/* Academic Overview Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
            <div style={{ background: '#fff', padding: '20px', borderRadius: '14px', border: '1px solid #eae7f0' }}>
              <div style={{ color: '#777386', fontSize: '12px', fontWeight: 600, marginBottom: '8px' }}>Pending Assignments</div>
              <div style={{ fontSize: '28px', fontWeight: 800, color: '#7655C9' }}>2</div>
              <div style={{ fontSize: '12px', color: '#C88724', marginTop: '4px' }}>1 Due this week</div>
            </div>

            <div style={{ background: '#fff', padding: '20px', borderRadius: '14px', border: '1px solid #eae7f0' }}>
              <div style={{ color: '#777386', fontSize: '12px', fontWeight: 600, marginBottom: '8px' }}>Term Attendance</div>
              <div style={{ fontSize: '28px', fontWeight: 800, color: '#25855A' }}>94.2%</div>
              <div style={{ fontSize: '12px', color: '#777386', marginTop: '4px' }}>49 / 52 Days Present</div>
            </div>

            <div style={{ background: '#fff', padding: '20px', borderRadius: '14px', border: '1px solid #eae7f0' }}>
              <div style={{ color: '#777386', fontSize: '12px', fontWeight: 600, marginBottom: '8px' }}>Topics to Revisit</div>
              <div style={{ fontSize: '28px', fontWeight: 800, color: '#D95364' }}>1</div>
              <div style={{ fontSize: '12px', color: '#D95364', marginTop: '4px' }}>Below 50% (Weak)</div>
            </div>

            <div style={{ background: '#fff', padding: '20px', borderRadius: '14px', border: '1px solid #eae7f0' }}>
              <div style={{ color: '#777386', fontSize: '12px', fontWeight: 600, marginBottom: '8px' }}>Enrolled Subjects</div>
              <div style={{ fontSize: '28px', fontWeight: 800, color: '#6673CC' }}>6</div>
              <div style={{ fontSize: '12px', color: '#777386', marginTop: '4px' }}>Grade 10 Curriculum</div>
            </div>
          </div>

          {/* Topic Performance Section (Weak, Good, Very Good) */}
          <div style={{ background: '#fff', padding: '24px', borderRadius: '16px', border: '1px solid #eae7f0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#282332' }}>Topic-Level Performance Analytics</h3>
              <span style={{ fontSize: '12px', color: '#777386' }}>All-Time Average (MCQ & Essay)</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {/* Very Good Topic */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', borderRadius: '10px', background: '#F7F6FA' }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '13px', color: '#282332' }}>Newton's Laws of Motion</div>
                  <div style={{ fontSize: '11px', color: '#777386' }}>Physics • 3 Assessments</div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <span style={{ fontWeight: 700, fontSize: '14px', color: '#25855A' }}>84.0%</span>
                  <span style={{ padding: '4px 10px', borderRadius: '12px', background: '#EAF5EE', color: '#25855A', fontSize: '11px', fontWeight: 700 }}>
                    Very Good (≥75%)
                  </span>
                </div>
              </div>

              {/* Good Topic */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', borderRadius: '10px', background: '#F7F6FA' }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '13px', color: '#282332' }}>Quadratic Equations</div>
                  <div style={{ fontSize: '11px', color: '#777386' }}>Mathematics • 2 Assessments</div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <span style={{ fontWeight: 700, fontSize: '14px', color: '#C88724' }}>68.5%</span>
                  <span style={{ padding: '4px 10px', borderRadius: '12px', background: '#FFF3E4', color: '#C88724', fontSize: '11px', fontWeight: 700 }}>
                    Good (50–74%)
                  </span>
                </div>
              </div>

              {/* Weak Topic */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', borderRadius: '10px', background: '#F7F6FA' }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '13px', color: '#282332' }}>Chemical Bonding & Structure</div>
                  <div style={{ fontSize: '11px', color: '#777386' }}>Chemistry • 2 Assessments</div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <span style={{ fontWeight: 700, fontSize: '14px', color: '#D95364' }}>42.0%</span>
                  <span style={{ padding: '4px 10px', borderRadius: '12px', background: '#FCECEF', color: '#D95364', fontSize: '11px', fontWeight: 700 }}>
                    Weak (&lt;50%)
                  </span>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

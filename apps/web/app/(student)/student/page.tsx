'use client';

import React, { useState, useEffect } from 'react';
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
  Search,
  ArrowRight,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ChevronRight,
  Radio,
} from 'lucide-react';
import { NotificationBell } from '../../components/notifications/NotificationBell';
import { fetchAPI } from '../../lib/api';
import { AttendanceSummary } from '@lpf/shared';

export default function StudentDashboardPage() {
  const router = useRouter();

  const [attendance, setAttendance] = useState<AttendanceSummary>({
    studentId: 'student-sahan-001',
    presentDays: 49,
    absentDays: 3,
    totalDays: 52,
    percentage: 94.2,
  });

  useEffect(() => {
    fetchAPI<{ summary: AttendanceSummary }>('/attendance/student/student-sahan-001')
      .then((res) => {
        if (res.success && res.data?.summary) {
          setAttendance(res.data.summary);
        }
      })
      .catch(() => {});
  }, []);

  const suggestedPrompts = [
    'Help me revise my weak topics in Chemistry',
    'Explain my mistakes in Physics Assignment 01',
    'Give me a summary of cell division',
    'Mata Newton ge 1st law explain karanna puluwanda',
  ];

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#F7F6FA' }}>
      {/* Sidebar */}
      <aside
        style={{
          width: '240px',
          background: '#fff',
          borderRight: '1px solid #eae7f0',
          padding: '24px 16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          position: 'sticky',
          top: 0,
          height: '100vh',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '0 8px 24px', borderBottom: '1px solid #f0edf5' }}>
          <div
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '10px',
              background: '#7655C9',
              color: '#fff',
              display: 'grid',
              placeItems: 'center',
              fontWeight: 800,
              fontSize: '16px',
            }}
          >
            LPF
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: '15px', color: '#282332' }}>IntelliLearn</div>
            <div style={{ fontSize: '11px', color: '#777386' }}>Student Portal</div>
          </div>
        </div>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '16px', flex: 1 }}>
          <Link
            href="/student"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              padding: '10px 12px',
              borderRadius: '8px',
              background: '#F0EBFA',
              color: '#7655C9',
              fontWeight: 650,
              textDecoration: 'none',
              fontSize: '13px',
            }}
          >
            <BookOpen size={18} />
            <span>Dashboard</span>
          </Link>

          <Link
            href="/student"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              padding: '10px 12px',
              borderRadius: '8px',
              color: '#615b70',
              textDecoration: 'none',
              fontSize: '13px',
            }}
          >
            <FileText size={18} />
            <span>Assignments</span>
          </Link>

          <Link
            href="/student"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              padding: '10px 12px',
              borderRadius: '8px',
              color: '#615b70',
              textDecoration: 'none',
              fontSize: '13px',
            }}
          >
            <TrendingUp size={18} />
            <span>Topic Performance</span>
          </Link>

          <Link
            href="/student"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              padding: '10px 12px',
              borderRadius: '8px',
              color: '#615b70',
              textDecoration: 'none',
              fontSize: '13px',
            }}
          >
            <CalendarCheck size={18} />
            <span>Attendance</span>
          </Link>

          <Link
            href="/student"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              padding: '10px 12px',
              borderRadius: '8px',
              color: '#615b70',
              textDecoration: 'none',
              fontSize: '13px',
            }}
          >
            <Award size={18} />
            <span>Term Reports</span>
          </Link>

          {/* Dedicated AI Assistant Screen Link (US-062) */}
          <Link
            href="/student/ai-assistant"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              padding: '10px 12px',
              borderRadius: '8px',
              color: '#7655C9',
              background: '#faf8fe',
              border: '1px solid #ebdffc',
              textDecoration: 'none',
              fontSize: '13px',
              marginTop: '12px',
              fontWeight: 700,
            }}
          >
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
        <header
          style={{
            height: '72px',
            background: '#fff',
            borderBottom: '1px solid #eae7f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0 32px',
            position: 'sticky',
            top: 0,
            zIndex: 30,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              background: '#F7F6FA',
              padding: '8px 16px',
              borderRadius: '10px',
              width: '320px',
              border: '1px solid #eae7f0',
            }}
          >
            <Search size={16} color="#9691a5" />
            <input
              placeholder="Search subjects, assignments, materials..."
              style={{ border: 'none', background: 'transparent', outline: 'none', width: '100%', fontSize: '13px' }}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
            {/* Universal Notification Bell (US-091 to US-094) */}
            <NotificationBell userId="student-sahan-001" />

            {/* Profile Avatar */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div
                style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '50%',
                  background: '#7655C9',
                  color: '#fff',
                  display: 'grid',
                  placeItems: 'center',
                  fontWeight: 700,
                  fontSize: '14px',
                }}
              >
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
            <h2 style={{ fontSize: '24px', fontWeight: 800, color: '#282332', margin: '0 0 6px 0' }}>
              Welcome back, Sahan! 👋
            </h2>
            <p style={{ margin: 0, color: '#777386', fontSize: '14px' }}>
              Here is your academic overview, RFID attendance summary, and coursework analytics.
            </p>
          </div>

          {/* AI Learning Assistant Preview Card (US-063: Redirection to dedicated screen) */}
          <div
            style={{
              background: 'linear-gradient(135deg, #7655C9 0%, #5833B5 100%)',
              borderRadius: '16px',
              padding: '24px',
              color: '#fff',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
              boxShadow: '0 8px 24px rgba(118, 85, 201, 0.2)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Sparkles size={22} color="#FCECEF" />
                <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 750 }}>Student AI Learning Assistant</h3>
              </div>
              <button
                onClick={() => router.push('/student/ai-assistant')}
                style={{
                  background: '#fff',
                  color: '#7655C9',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '8px 16px',
                  fontWeight: 700,
                  fontSize: '13px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
                }}
              >
                <span>Open Assistant Screen</span>
                <ArrowRight size={14} />
              </button>
            </div>
            <p style={{ margin: 0, fontSize: '13px', opacity: 0.95, lineHeight: 1.5 }}>
              Ask questions across your enrolled subjects in English, සිංහල, or Singlish. Responses are grounded in
              authorized teacher materials. Practice questions stay in chat and never affect formal marks.
            </p>

            {/* Suggested Prompt Chips (Passes prompt query to /student/ai-assistant?prompt=...) */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
              {suggestedPrompts.map((prompt, i) => (
                <button
                  key={i}
                  onClick={() => router.push(`/student/ai-assistant?prompt=${encodeURIComponent(prompt)}`)}
                  style={{
                    background: 'rgba(255, 255, 255, 0.16)',
                    border: '1px solid rgba(255, 255, 255, 0.35)',
                    borderRadius: '20px',
                    padding: '6px 14px',
                    color: '#fff',
                    fontSize: '12px',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                  onMouseOver={(e) => (e.currentTarget.style.background = 'rgba(255,255,255,0.25)')}
                  onMouseOut={(e) => (e.currentTarget.style.background = 'rgba(255,255,255,0.16)')}
                >
                  "{prompt}" →
                </button>
              ))}
            </div>
          </div>

          {/* Academic Overview Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
            <div style={{ background: '#fff', padding: '20px', borderRadius: '14px', border: '1px solid #eae7f0' }}>
              <div style={{ color: '#777386', fontSize: '12px', fontWeight: 600, marginBottom: '8px' }}>
                Pending Assignments
              </div>
              <div style={{ fontSize: '28px', fontWeight: 800, color: '#7655C9' }}>2</div>
              <div style={{ fontSize: '12px', color: '#C88724', marginTop: '4px' }}>1 Due this week</div>
            </div>

            {/* Live RFID Attendance Summary Card (US-077 & US-078) */}
            <div style={{ background: '#fff', padding: '20px', borderRadius: '14px', border: '1px solid #eae7f0' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                <span style={{ color: '#777386', fontSize: '12px', fontWeight: 600 }}>Term Attendance</span>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '10px',
                    fontWeight: 700,
                    color: '#25855A',
                    background: '#EAF5EE',
                    padding: '2px 6px',
                    borderRadius: '6px',
                  }}
                >
                  <Radio size={11} /> RFID Verified
                </span>
              </div>
              <div style={{ fontSize: '28px', fontWeight: 800, color: '#25855A' }}>{attendance.percentage}%</div>
              <div style={{ fontSize: '12px', color: '#777386', marginTop: '4px' }}>
                {attendance.presentDays} / {attendance.totalDays} Days Present
              </div>
            </div>

            <div style={{ background: '#fff', padding: '20px', borderRadius: '14px', border: '1px solid #eae7f0' }}>
              <div style={{ color: '#777386', fontSize: '12px', fontWeight: 600, marginBottom: '8px' }}>
                Topics to Revisit
              </div>
              <div style={{ fontSize: '28px', fontWeight: 800, color: '#D95364' }}>1</div>
              <div style={{ fontSize: '12px', color: '#D95364', marginTop: '4px' }}>Below 50% (Weak Category)</div>
            </div>

            <div style={{ background: '#fff', padding: '20px', borderRadius: '14px', border: '1px solid #eae7f0' }}>
              <div style={{ color: '#777386', fontSize: '12px', fontWeight: 600, marginBottom: '8px' }}>
                Enrolled Subjects
              </div>
              <div style={{ fontSize: '28px', fontWeight: 800, color: '#6673CC' }}>6</div>
              <div style={{ fontSize: '12px', color: '#777386', marginTop: '4px' }}>Grade 10 Curriculum</div>
            </div>
          </div>

          {/* Topic Performance Section (Weak, Good, Very Good) */}
          <div style={{ background: '#fff', padding: '24px', borderRadius: '16px', border: '1px solid #eae7f0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#282332' }}>
                Topic-Level Performance Analytics
              </h3>
              <span style={{ fontSize: '12px', color: '#777386' }}>All-Time Average (MCQ & Essay)</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {/* Very Good Topic */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '12px 16px',
                  borderRadius: '10px',
                  background: '#F7F6FA',
                }}
              >
                <div>
                  <div style={{ fontWeight: 600, fontSize: '13px', color: '#282332' }}>Newton's Laws of Motion</div>
                  <div style={{ fontSize: '11px', color: '#777386' }}>Physics • 3 Assessments</div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <span style={{ fontWeight: 700, fontSize: '14px', color: '#25855A' }}>84.0%</span>
                  <span
                    style={{
                      padding: '4px 10px',
                      borderRadius: '12px',
                      background: '#EAF5EE',
                      color: '#25855A',
                      fontSize: '11px',
                      fontWeight: 700,
                    }}
                  >
                    Very Good (≥75%)
                  </span>
                </div>
              </div>

              {/* Good Topic */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '12px 16px',
                  borderRadius: '10px',
                  background: '#F7F6FA',
                }}
              >
                <div>
                  <div style={{ fontWeight: 600, fontSize: '13px', color: '#282332' }}>Quadratic Equations</div>
                  <div style={{ fontSize: '11px', color: '#777386' }}>Mathematics • 2 Assessments</div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <span style={{ fontWeight: 700, fontSize: '14px', color: '#C88724' }}>68.5%</span>
                  <span
                    style={{
                      padding: '4px 10px',
                      borderRadius: '12px',
                      background: '#FFF3E4',
                      color: '#C88724',
                      fontSize: '11px',
                      fontWeight: 700,
                    }}
                  >
                    Good (50–74%)
                  </span>
                </div>
              </div>

              {/* Weak Topic */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '12px 16px',
                  borderRadius: '10px',
                  background: '#F7F6FA',
                }}
              >
                <div>
                  <div style={{ fontWeight: 600, fontSize: '13px', color: '#282332' }}>Chemical Bonding & Structure</div>
                  <div style={{ fontSize: '11px', color: '#777386' }}>Chemistry • 2 Assessments</div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <span style={{ fontWeight: 700, fontSize: '14px', color: '#D95364' }}>42.0%</span>
                  <span
                    style={{
                      padding: '4px 10px',
                      borderRadius: '12px',
                      background: '#FCECEF',
                      color: '#D95364',
                      fontSize: '11px',
                      fontWeight: 700,
                    }}
                  >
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

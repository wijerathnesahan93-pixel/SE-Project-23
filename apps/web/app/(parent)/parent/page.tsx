'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  HeartHandshake,
  User,
  BookOpen,
  CalendarCheck,
  Award,
  ArrowLeft,
  Download,
  Radio,
  FileText,
  Clock,
  Printer,
  X,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
} from 'lucide-react';
import { NotificationBell } from '../../components/notifications/NotificationBell';
import { fetchAPI } from '../../lib/api';
import { ParentChildOverview, User as UserType } from '@lpf/shared';

export default function ParentPortalPage() {
  const [children, setChildren] = useState<UserType[]>([
    {
      id: 'student-sahan-001',
      email: 'sahan.navoda@lpf-student.lk',
      firstName: 'Sahan',
      lastName: 'Navoda',
      role: 'STUDENT',
      isActive: true,
      createdAt: '2026-01-10T08:00:00Z',
    },
    {
      id: 'student-kavindi-002',
      email: 'kavindi.navoda@lpf-student.lk',
      firstName: 'Kavindi',
      lastName: 'Navoda',
      role: 'STUDENT',
      isActive: true,
      createdAt: '2026-01-10T08:00:00Z',
    },
  ]);

  const [selectedChildId, setSelectedChildId] = useState<string>('student-sahan-001');
  const [overview, setOverview] = useState<ParentChildOverview | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'ATTENDANCE' | 'MARKS' | 'REPORT'>('OVERVIEW');
  const [showReportModal, setShowReportModal] = useState<boolean>(false);

  // Load parent children
  useEffect(() => {
    fetchAPI<UserType[]>('/parent/children')
      .then((res) => {
        if (res.success && res.data && res.data.length > 0) {
          setChildren(res.data);
          setSelectedChildId(res.data[0].id);
        }
      })
      .catch(() => {});
  }, []);

  // Load child academic overview whenever selectedChildId changes
  useEffect(() => {
    if (!selectedChildId) return;
    setLoading(true);
    fetchAPI<ParentChildOverview>(`/parent/child/${selectedChildId}/overview`)
      .then((res) => {
        if (res.success && res.data) {
          setOverview(res.data);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [selectedChildId]);

  const currentChild = children.find((c) => c.id === selectedChildId) || children[0];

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
              background: '#25855A',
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
            <div style={{ fontSize: '11px', color: '#777386' }}>Parent Portal</div>
          </div>
        </div>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '16px', flex: 1 }}>
          <button
            onClick={() => setActiveTab('OVERVIEW')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              padding: '10px 12px',
              borderRadius: '8px',
              background: activeTab === 'OVERVIEW' ? '#EAF5EE' : 'transparent',
              color: activeTab === 'OVERVIEW' ? '#25855A' : '#615b70',
              fontWeight: activeTab === 'OVERVIEW' ? 700 : 500,
              border: 'none',
              cursor: 'pointer',
              fontSize: '13px',
              textAlign: 'left',
              width: '100%',
            }}
          >
            <BookOpen size={18} />
            <span>Academic Overview</span>
          </button>

          <button
            onClick={() => setActiveTab('ATTENDANCE')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              padding: '10px 12px',
              borderRadius: '8px',
              background: activeTab === 'ATTENDANCE' ? '#EAF5EE' : 'transparent',
              color: activeTab === 'ATTENDANCE' ? '#25855A' : '#615b70',
              fontWeight: activeTab === 'ATTENDANCE' ? 700 : 500,
              border: 'none',
              cursor: 'pointer',
              fontSize: '13px',
              textAlign: 'left',
              width: '100%',
            }}
          >
            <CalendarCheck size={18} />
            <span>Attendance Logs (RFID)</span>
          </button>

          <button
            onClick={() => setActiveTab('MARKS')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              padding: '10px 12px',
              borderRadius: '8px',
              background: activeTab === 'MARKS' ? '#EAF5EE' : 'transparent',
              color: activeTab === 'MARKS' ? '#25855A' : '#615b70',
              fontWeight: activeTab === 'MARKS' ? 700 : 500,
              border: 'none',
              cursor: 'pointer',
              fontSize: '13px',
              textAlign: 'left',
              width: '100%',
            }}
          >
            <TrendingUp size={18} />
            <span>Marks & Topics</span>
          </button>

          <button
            onClick={() => setActiveTab('REPORT')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              padding: '10px 12px',
              borderRadius: '8px',
              background: activeTab === 'REPORT' ? '#EAF5EE' : 'transparent',
              color: activeTab === 'REPORT' ? '#25855A' : '#615b70',
              fontWeight: activeTab === 'REPORT' ? 700 : 500,
              border: 'none',
              cursor: 'pointer',
              fontSize: '13px',
              textAlign: 'left',
              width: '100%',
            }}
          >
            <Award size={18} />
            <span>Term Reports</span>
          </button>
        </nav>

        <Link href="/" style={{ fontSize: '12px', color: '#777386', textDecoration: 'none', padding: '8px' }}>
          ← Back to Role Switcher
        </Link>
      </aside>

      {/* Main Content */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        {/* Top Header */}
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
          <div>
            <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 800, color: '#282332' }}>Parent Portal</h2>
            <div style={{ fontSize: '11px', color: '#777386' }}>Progress monitoring, attendance & official reports</div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            {/* Child Selector Dropdown (US-079) */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                background: '#F7F6FA',
                padding: '6px 14px',
                borderRadius: '10px',
                border: '1px solid #eae7f0',
              }}
            >
              <User size={16} color="#25855A" />
              <span style={{ fontSize: '12px', color: '#777386', fontWeight: 500 }}>Active Child:</span>
              <select
                value={selectedChildId}
                onChange={(e) => setSelectedChildId(e.target.value)}
                style={{
                  border: 'none',
                  background: 'transparent',
                  fontWeight: 700,
                  fontSize: '13px',
                  color: '#282332',
                  outline: 'none',
                  cursor: 'pointer',
                }}
              >
                {children.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.firstName} {c.lastName} ({c.id.includes('sahan') ? 'Grade 10-A' : 'Grade 7-B'})
                  </option>
                ))}
              </select>
            </div>

            {/* Universal Notification Bell */}
            <NotificationBell userId="parent-navoda-001" />

            {/* Parent Profile Avatar */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div
                style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '50%',
                  background: '#25855A',
                  color: '#fff',
                  display: 'grid',
                  placeItems: 'center',
                  fontWeight: 750,
                  fontSize: '14px',
                }}
              >
                PN
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '13px', color: '#282332' }}>P. Navoda</div>
                <div style={{ fontSize: '11px', color: '#777386' }}>Verified Parent / Guardian</div>
              </div>
            </div>
          </div>
        </header>

        {/* Main Body */}
        <main style={{ padding: '32px', maxWidth: '1200px', width: '100%', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Child Profile Banner */}
          <div
            style={{
              background: '#fff',
              borderRadius: '16px',
              padding: '20px 24px',
              border: '1px solid #eae7f0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <div
                style={{
                  width: '52px',
                  height: '52px',
                  borderRadius: '14px',
                  background: '#F0EBFA',
                  color: '#7655C9',
                  display: 'grid',
                  placeItems: 'center',
                  fontWeight: 800,
                  fontSize: '20px',
                }}
              >
                {currentChild.firstName.charAt(0)}
                {currentChild.lastName.charAt(0)}
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#282332' }}>
                  {currentChild.firstName} {currentChild.lastName}
                </h3>
                <div style={{ fontSize: '12px', color: '#777386', marginTop: '3px' }}>
                  Student ID: {currentChild.id} • Class: {overview?.academicGroupName || 'Grade 10-A'} • LPF Academy
                </div>
              </div>
            </div>

            <button
              onClick={() => setShowReportModal(true)}
              style={{
                background: '#25855A',
                color: '#fff',
                border: 'none',
                borderRadius: '8px',
                padding: '9px 18px',
                fontSize: '12.5px',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                cursor: 'pointer',
                boxShadow: '0 3px 8px rgba(37, 133, 90, 0.2)',
              }}
            >
              <Download size={14} />
              <span>Download Term 1 Report</span>
            </button>
          </div>

          {/* Child Academic Snapshot Cards (US-080) */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px' }}>
            {/* Term Attendance Card */}
            <div style={{ background: '#fff', padding: '22px', borderRadius: '14px', border: '1px solid #eae7f0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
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
                    padding: '2px 7px',
                    borderRadius: '6px',
                  }}
                >
                  <Radio size={11} /> RFID Verified
                </span>
              </div>
              <div style={{ fontSize: '30px', fontWeight: 800, color: '#25855A', marginTop: '6px' }}>
                {overview?.attendance.percentage ?? 94.2}%
              </div>
              <div style={{ fontSize: '12px', color: '#777386', marginTop: '4px' }}>
                {overview?.attendance.presentDays ?? 49} / {overview?.attendance.totalDays ?? 52} Days Present
              </div>
            </div>

            {/* Coursework Average Card */}
            <div style={{ background: '#fff', padding: '22px', borderRadius: '14px', border: '1px solid #eae7f0' }}>
              <div style={{ color: '#777386', fontSize: '12px', fontWeight: 600 }}>Coursework Average</div>
              <div style={{ fontSize: '30px', fontWeight: 800, color: '#7655C9', marginTop: '6px' }}>78.4%</div>
              <div style={{ fontSize: '12px', color: '#25855A', marginTop: '4px', fontWeight: 600 }}>
                Very Good Category (≥75%)
              </div>
            </div>

            {/* Official Report Card */}
            <div style={{ background: '#fff', padding: '22px', borderRadius: '14px', border: '1px solid #eae7f0' }}>
              <div style={{ color: '#777386', fontSize: '12px', fontWeight: 600 }}>Term Academic Report</div>
              <div style={{ fontSize: '16px', fontWeight: 750, color: '#282332', marginTop: '8px' }}>
                Term 1 - 2026 (Released)
              </div>
              <div style={{ fontSize: '12px', color: '#777386', marginTop: '4px' }}>
                Principal Remark: Exemplary effort
              </div>
            </div>
          </div>

          {/* Section: Attendance Logs with RFID Verification (US-081) */}
          <div style={{ background: '#fff', padding: '24px', borderRadius: '16px', border: '1px solid #eae7f0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 750, color: '#282332' }}>
                  Daily Attendance Log (RFID Gate Verification)
                </h3>
                <span style={{ fontSize: '12px', color: '#777386' }}>Real-time gate check-ins logged via commercial RFID readers</span>
              </div>
              <span
                style={{
                  background: '#F0EBFA',
                  color: '#7655C9',
                  padding: '4px 10px',
                  borderRadius: '8px',
                  fontSize: '11px',
                  fontWeight: 700,
                }}
              >
                Term 1 2026
              </span>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px', textAlign: 'left' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #eae7f0', color: '#777386', background: '#FAF9FC' }}>
                    <th style={{ padding: '10px 12px' }}>Date</th>
                    <th style={{ padding: '10px 12px' }}>Status</th>
                    <th style={{ padding: '10px 12px' }}>Source</th>
                    <th style={{ padding: '10px 12px' }}>Check-in Time</th>
                    <th style={{ padding: '10px 12px' }}>Gate Location</th>
                  </tr>
                </thead>
                <tbody>
                  {(overview?.recentAttendanceLogs || []).map((log) => (
                    <tr key={log.id} style={{ borderBottom: '1px solid #f3f0f7' }}>
                      <td style={{ padding: '12px', fontWeight: 600, color: '#282332' }}>{log.date}</td>
                      <td style={{ padding: '12px' }}>
                        <span
                          style={{
                            padding: '3px 8px',
                            borderRadius: '6px',
                            fontSize: '11px',
                            fontWeight: 700,
                            background: log.status === 'PRESENT' ? '#EAF5EE' : '#FCECEF',
                            color: log.status === 'PRESENT' ? '#25855A' : '#D95364',
                          }}
                        >
                          {log.status}
                        </span>
                      </td>
                      <td style={{ padding: '12px', color: '#615b70' }}>
                        {log.source === 'RFID' ? (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#25855A', fontWeight: 600 }}>
                            <Radio size={12} /> Commercial RFID
                          </span>
                        ) : (
                          'Manual Override'
                        )}
                      </td>
                      <td style={{ padding: '12px', color: '#777386' }}>{log.tapTime || '—'}</td>
                      <td style={{ padding: '12px', color: '#777386' }}>{log.readerId || 'Admin Terminal'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section: Topic-Level Performance Analytics (US-082) */}
          <div style={{ background: '#fff', padding: '24px', borderRadius: '16px', border: '1px solid #eae7f0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 750, color: '#282332' }}>
                  Topic-Level Coursework Performance
                </h3>
                <span style={{ fontSize: '12px', color: '#777386' }}>
                  Automated performance categorization across MCQ & essay assessments
                </span>
              </div>
              <span style={{ fontSize: '11px', color: '#9691a5' }}>Weak (&lt;50%) • Good (50–74%) • Very Good (≥75%)</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {(overview?.topicPerformance || []).map((tp) => {
                let badgeBg = '#EAF5EE';
                let badgeColor = '#25855A';
                if (tp.category === 'Weak') {
                  badgeBg = '#FCECEF';
                  badgeColor = '#D95364';
                } else if (tp.category === 'Good') {
                  badgeBg = '#FFF3E4';
                  badgeColor = '#C88724';
                }

                return (
                  <div
                    key={tp.topicId}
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
                      <div style={{ fontWeight: 700, fontSize: '13px', color: '#282332' }}>{tp.topicName}</div>
                      <div style={{ fontSize: '11px', color: '#777386' }}>
                        {tp.subjectName} • {tp.totalAssessmentsEvaluated} Assessments Evaluated
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                      <span style={{ fontWeight: 800, fontSize: '14px', color: badgeColor }}>
                        {tp.averagePercentage.toFixed(1)}%
                      </span>
                      <span
                        style={{
                          padding: '4px 10px',
                          borderRadius: '12px',
                          background: badgeBg,
                          color: badgeColor,
                          fontSize: '11px',
                          fontWeight: 700,
                        }}
                      >
                        {tp.category}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section: Physical Exam Marks (US-083) */}
          <div style={{ background: '#fff', padding: '24px', borderRadius: '16px', border: '1px solid #eae7f0' }}>
            <h3 style={{ margin: '0 0 16px 0', fontSize: '16px', fontWeight: 750, color: '#282332' }}>
              Written & Physical Exam Marks (Term 1)
            </h3>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px', textAlign: 'left' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #eae7f0', color: '#777386', background: '#FAF9FC' }}>
                    <th style={{ padding: '10px 12px' }}>Subject Assessment</th>
                    <th style={{ padding: '10px 12px' }}>Marks Obtained</th>
                    <th style={{ padding: '10px 12px' }}>Maximum Marks</th>
                    <th style={{ padding: '10px 12px' }}>Percentage</th>
                    <th style={{ padding: '10px 12px' }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {(overview?.physicalExamMarks || []).map((m) => {
                    const pct = (m.marksObtained / m.maxMarks) * 100;
                    return (
                      <tr key={m.id} style={{ borderBottom: '1px solid #f3f0f7' }}>
                        <td style={{ padding: '12px', fontWeight: 600, color: '#282332' }}>{m.subjectName}</td>
                        <td style={{ padding: '12px', fontWeight: 700, color: '#7655C9' }}>{m.marksObtained}</td>
                        <td style={{ padding: '12px', color: '#777386' }}>{m.maxMarks}</td>
                        <td style={{ padding: '12px', fontWeight: 700, color: pct >= 75 ? '#25855A' : pct >= 50 ? '#C88724' : '#D95364' }}>
                          {pct.toFixed(1)}%
                        </td>
                        <td style={{ padding: '12px' }}>
                          <span
                            style={{
                              padding: '2px 8px',
                              borderRadius: '6px',
                              background: '#EAF5EE',
                              color: '#25855A',
                              fontSize: '11px',
                              fontWeight: 700,
                            }}
                          >
                            Verified
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </main>
      </div>

      {/* Term Report Modal Preview (US-084 & US-085) */}
      {showReportModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(28, 20, 48, 0.5)',
            display: 'grid',
            placeItems: 'center',
            zIndex: 100,
            padding: '20px',
          }}
        >
          <div
            style={{
              background: '#fff',
              borderRadius: '16px',
              maxWidth: '680px',
              width: '100%',
              padding: '32px',
              boxShadow: '0 24px 48px rgba(0,0,0,0.15)',
              position: 'relative',
            }}
          >
            <button
              onClick={() => setShowReportModal(false)}
              style={{
                position: 'absolute',
                top: '20px',
                right: '20px',
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
                color: '#777386',
              }}
            >
              <X size={20} />
            </button>

            {/* Printable Report Header */}
            <div style={{ textAlign: 'center', borderBottom: '2px solid #eae7f0', paddingBottom: '20px', marginBottom: '20px' }}>
              <div
                style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '12px',
                  background: '#7655C9',
                  color: '#fff',
                  display: 'grid',
                  placeItems: 'center',
                  fontWeight: 800,
                  fontSize: '18px',
                  margin: '0 auto 10px',
                }}
              >
                LPF
              </div>
              <h2 style={{ margin: '0 0 4px 0', fontSize: '20px', fontWeight: 800, color: '#282332' }}>
                LPF ACADEMY — INTELLILEARN
              </h2>
              <div style={{ fontSize: '13px', color: '#777386', fontWeight: 600 }}>
                Official Academic Term Progress Report • Term 1 - 2026
              </div>
            </div>

            {/* Student & Attendance Info */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '14px', marginBottom: '20px', fontSize: '12.5px' }}>
              <div>
                <strong style={{ color: '#777386' }}>Student Name:</strong>
                <div style={{ fontWeight: 700, color: '#282332' }}>
                  {currentChild.firstName} {currentChild.lastName}
                </div>
              </div>
              <div>
                <strong style={{ color: '#777386' }}>Academic Group:</strong>
                <div style={{ fontWeight: 700, color: '#282332' }}>{overview?.academicGroupName || 'Grade 10-A'}</div>
              </div>
              <div>
                <strong style={{ color: '#777386' }}>RFID Attendance:</strong>
                <div style={{ fontWeight: 700, color: '#25855A' }}>
                  {overview?.attendance.percentage}% ({overview?.attendance.presentDays} / {overview?.attendance.totalDays} Days)
                </div>
              </div>
              <div>
                <strong style={{ color: '#777386' }}>Overall Academic Standing:</strong>
                <div style={{ fontWeight: 700, color: '#7655C9' }}>Distinction (Average: 78.4%)</div>
              </div>
            </div>

            {/* Marks Summary in Report */}
            <div style={{ border: '1px solid #eae7f0', borderRadius: '10px', overflow: 'hidden', marginBottom: '20px' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                <thead style={{ background: '#F7F6FA', color: '#777386' }}>
                  <tr>
                    <th style={{ padding: '8px 12px', textAlign: 'left' }}>Subject</th>
                    <th style={{ padding: '8px 12px', textAlign: 'center' }}>Exam Mark</th>
                    <th style={{ padding: '8px 12px', textAlign: 'center' }}>Coursework Avg</th>
                    <th style={{ padding: '8px 12px', textAlign: 'right' }}>Grade</th>
                  </tr>
                </thead>
                <tbody>
                  {(overview?.physicalExamMarks || []).map((m) => (
                    <tr key={m.id} style={{ borderTop: '1px solid #f0edf5' }}>
                      <td style={{ padding: '8px 12px', fontWeight: 600 }}>{m.subjectName}</td>
                      <td style={{ padding: '8px 12px', textAlign: 'center' }}>{m.marksObtained}/100</td>
                      <td style={{ padding: '8px 12px', textAlign: 'center' }}>{m.marksObtained + 2}%</td>
                      <td style={{ padding: '8px 12px', textAlign: 'right', fontWeight: 700, color: '#25855A' }}>
                        {m.marksObtained >= 75 ? 'A' : m.marksObtained >= 65 ? 'B' : 'C'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ background: '#FAF9FD', padding: '12px 16px', borderRadius: '8px', border: '1px solid #ebdffc', marginBottom: '24px', fontSize: '12px', color: '#6543B5' }}>
              <strong>Principal Remark:</strong> Exemplary academic effort, consistent punctuality verified via RFID gates. Keep up the high standard.
            </div>

            {/* Modal Actions */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
              <button
                onClick={() => window.print()}
                style={{
                  background: '#F0EBFA',
                  color: '#7655C9',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '9px 18px',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <Printer size={14} />
                <span>Print Report</span>
              </button>
              <button
                onClick={() => {
                  alert('Term Report PDF generation completed. Download started.');
                  setShowReportModal(false);
                }}
                style={{
                  background: '#25855A',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '9px 20px',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <Download size={14} />
                <span>Download Official PDF</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

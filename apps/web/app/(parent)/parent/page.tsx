'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { HeartHandshake, User, BookOpen, CalendarCheck, Award, ArrowLeft, Download } from 'lucide-react';

export default function ParentPortalPage() {
  const [selectedChild, setSelectedChild] = useState('Sahan Navoda (Grade 10-A)');

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#F7F6FA' }}>
      {/* Sidebar */}
      <aside style={{ width: '240px', background: '#fff', borderRight: '1px solid #eae7f0', padding: '24px 16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '0 8px 24px', borderBottom: '1px solid #f0edf5' }}>
          <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: '#25855A', color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800 }}>
            LPF
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: '15px', color: '#282332' }}>IntelliLearn</div>
            <div style={{ fontSize: '11px', color: '#777386' }}>Parent Portal</div>
          </div>
        </div>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '16px', flex: 1 }}>
          <div style={{ padding: '10px 12px', borderRadius: '8px', background: '#EAF5EE', color: '#25855A', fontWeight: 600, fontSize: '13px' }}>
            Academic Overview
          </div>
          <div style={{ padding: '10px 12px', borderRadius: '8px', color: '#615b70', fontSize: '13px' }}>
            Enrolled Subjects
          </div>
          <div style={{ padding: '10px 12px', borderRadius: '8px', color: '#615b70', fontSize: '13px' }}>
            Assignment Results
          </div>
          <div style={{ padding: '10px 12px', borderRadius: '8px', color: '#615b70', fontSize: '13px' }}>
            Physical Exam Marks
          </div>
          <div style={{ padding: '10px 12px', borderRadius: '8px', color: '#615b70', fontSize: '13px' }}>
            Attendance Summary
          </div>
          <div style={{ padding: '10px 12px', borderRadius: '8px', color: '#615b70', fontSize: '13px' }}>
            Term Academic Reports
          </div>
        </nav>

        <Link href="/" style={{ fontSize: '12px', color: '#777386', textDecoration: 'none', padding: '8px' }}>
          ← Back to Role Switcher
        </Link>
      </aside>

      {/* Main Content */}
      <div style={{ flex: 1, padding: '32px' }}>
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '24px', fontWeight: 800, color: '#282332' }}>Parent Portal</h2>
            <p style={{ margin: '4px 0 0 0', color: '#777386', fontSize: '14px' }}>
              Member 4 Scope: Linked children progress monitoring and Term Report downloads.
            </p>
          </div>

          {/* Child Selector */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', background: '#fff', padding: '6px 14px', borderRadius: '10px', border: '1px solid #eae7f0' }}>
            <User size={16} color="#25855A" />
            <span style={{ fontSize: '12px', color: '#777386' }}>Linked Child:</span>
            <select
              value={selectedChild}
              onChange={(e) => setSelectedChild(e.target.value)}
              style={{ border: 'none', background: 'transparent', fontWeight: 700, fontSize: '13px', color: '#282332', outline: 'none' }}
            >
              <option>Sahan Navoda (Grade 10-A)</option>
              <option>Kavindi Navoda (Grade 7-B)</option>
            </select>
          </div>
        </header>

        {/* Child Academic Snapshot */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px', marginBottom: '28px' }}>
          <div style={{ background: '#fff', padding: '20px', borderRadius: '14px', border: '1px solid #eae7f0' }}>
            <div style={{ color: '#777386', fontSize: '12px' }}>Term Attendance</div>
            <div style={{ fontSize: '26px', fontWeight: 800, color: '#25855A', marginTop: '4px' }}>94.2%</div>
            <div style={{ fontSize: '12px', color: '#777386', marginTop: '4px' }}>RFID Verified (49 / 52 Days)</div>
          </div>
          <div style={{ background: '#fff', padding: '20px', borderRadius: '14px', border: '1px solid #eae7f0' }}>
            <div style={{ color: '#777386', fontSize: '12px' }}>Coursework Average</div>
            <div style={{ fontSize: '26px', fontWeight: 800, color: '#7655C9', marginTop: '4px' }}>78.4%</div>
            <div style={{ fontSize: '12px', color: '#25855A', marginTop: '4px' }}>Very Good (≥75%)</div>
          </div>
          <div style={{ background: '#fff', padding: '20px', borderRadius: '14px', border: '1px solid #eae7f0' }}>
            <div style={{ color: '#777386', fontSize: '12px' }}>Term Academic Report</div>
            <div style={{ fontSize: '14px', fontWeight: 700, color: '#282332', marginTop: '8px' }}>Term 1 - 2026 (Released)</div>
            <button style={{ marginTop: '10px', background: '#25855A', color: '#fff', border: 'none', borderRadius: '8px', padding: '6px 14px', fontSize: '12px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
              <Download size={13} />
              <span>Download PDF</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

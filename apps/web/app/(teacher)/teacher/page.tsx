'use client';

import React from 'react';
import Link from 'next/link';
import { BookOpen, FolderPlus, PlusCircle, CheckSquare, Award, ArrowLeft, Upload } from 'lucide-react';

export default function TeacherPortalPage() {
  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#F7F6FA' }}>
      {/* Sidebar */}
      <aside style={{ width: '240px', background: '#fff', borderRight: '1px solid #eae7f0', padding: '24px 16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '0 8px 24px', borderBottom: '1px solid #f0edf5' }}>
          <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: '#6673CC', color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800 }}>
            LPF
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: '15px', color: '#282332' }}>IntelliLearn</div>
            <div style={{ fontSize: '11px', color: '#777386' }}>Teacher Portal</div>
          </div>
        </div>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '16px', flex: 1 }}>
          <div style={{ padding: '10px 12px', borderRadius: '8px', background: '#EEF1FF', color: '#6673CC', fontWeight: 600, fontSize: '13px' }}>
            My Assigned Subjects
          </div>
          <div style={{ padding: '10px 12px', borderRadius: '8px', color: '#615b70', fontSize: '13px' }}>
            Materials Library (Subject→Topic→Files)
          </div>
          <div style={{ padding: '10px 12px', borderRadius: '8px', color: '#615b70', fontSize: '13px' }}>
            Create Assignment (MCQ / Essay)
          </div>
          <div style={{ padding: '10px 12px', borderRadius: '8px', color: '#615b70', fontSize: '13px' }}>
            Submissions & Marking
          </div>
          <div style={{ padding: '10px 12px', borderRadius: '8px', color: '#615b70', fontSize: '13px' }}>
            Physical Exam Marks
          </div>
          <div style={{ padding: '10px 12px', borderRadius: '8px', color: '#615b70', fontSize: '13px' }}>
            Group Topic Performance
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
            <h2 style={{ margin: 0, fontSize: '24px', fontWeight: 800, color: '#282332' }}>Teacher Portal</h2>
            <p style={{ margin: '4px 0 0 0', color: '#777386', fontSize: '14px' }}>
              Member 2 Scope: Assigned subjects, materials upload hierarchy, and assignment authoring.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '12px' }}>
            <button style={{ background: '#fff', border: '1px solid #eae7f0', borderRadius: '10px', padding: '10px 16px', fontWeight: 600, fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', color: '#282332' }}>
              <Upload size={16} />
              <span>Upload Materials</span>
            </button>
            <button style={{ background: '#6673CC', color: '#fff', border: 'none', borderRadius: '10px', padding: '10px 18px', fontWeight: 600, fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
              <PlusCircle size={16} />
              <span>Create Assignment</span>
            </button>
          </div>
        </header>

        {/* Assigned Subjects Overview */}
        <div style={{ background: '#fff', borderRadius: '16px', border: '1px solid #eae7f0', padding: '24px' }}>
          <h3 style={{ margin: '0 0 16px 0', fontSize: '16px', fontWeight: 700, color: '#282332' }}>Assigned Subjects & Academic Groups</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
            <div style={{ border: '1px solid #eae7f0', borderRadius: '12px', padding: '16px', background: '#F7F6FA' }}>
              <div style={{ fontWeight: 700, fontSize: '15px', color: '#282332' }}>Physics (Grade 10-A)</div>
              <div style={{ fontSize: '12px', color: '#777386', marginTop: '4px' }}>32 Students • 4 Topics • 12 Files Uploaded</div>
              <div style={{ marginTop: '12px', display: 'flex', gap: '8px' }}>
                <span style={{ fontSize: '11px', background: '#EAF5EE', color: '#25855A', padding: '3px 8px', borderRadius: '6px', fontWeight: 600 }}>Active</span>
                <span style={{ fontSize: '11px', background: '#F0EBFA', color: '#7655C9', padding: '3px 8px', borderRadius: '6px', fontWeight: 600 }}>1 Pending Essay</span>
              </div>
            </div>

            <div style={{ border: '1px solid #eae7f0', borderRadius: '12px', padding: '16px', background: '#F7F6FA' }}>
              <div style={{ fontWeight: 700, fontSize: '15px', color: '#282332' }}>Chemistry (Grade 10-B)</div>
              <div style={{ fontSize: '12px', color: '#777386', marginTop: '4px' }}>28 Students • 3 Topics • 8 Files Uploaded</div>
              <div style={{ marginTop: '12px', display: 'flex', gap: '8px' }}>
                <span style={{ fontSize: '11px', background: '#EAF5EE', color: '#25855A', padding: '3px 8px', borderRadius: '6px', fontWeight: 600 }}>Active</span>
                <span style={{ fontSize: '11px', background: '#FFF3E4', color: '#C88724', padding: '3px 8px', borderRadius: '6px', fontWeight: 600 }}>MCQ Active</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

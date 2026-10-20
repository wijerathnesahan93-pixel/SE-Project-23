'use client';

import React from 'react';
import Link from 'next/link';
import { Shield, Users, School, BookOpen, UserPlus, Settings, Bell, ArrowLeft } from 'lucide-react';

export default function AdminPortalPage() {
  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#F7F6FA' }}>
      {/* Sidebar */}
      <aside style={{ width: '240px', background: '#fff', borderRight: '1px solid #eae7f0', padding: '24px 16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '0 8px 24px', borderBottom: '1px solid #f0edf5' }}>
          <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: '#7655C9', color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800 }}>
            LPF
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: '15px', color: '#282332' }}>IntelliLearn</div>
            <div style={{ fontSize: '11px', color: '#777386' }}>Administrator</div>
          </div>
        </div>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '16px', flex: 1 }}>
          <div style={{ padding: '10px 12px', borderRadius: '8px', background: '#F0EBFA', color: '#7655C9', fontWeight: 600, fontSize: '13px' }}>
            User Management
          </div>
          <div style={{ padding: '10px 12px', borderRadius: '8px', color: '#615b70', fontSize: '13px' }}>
            Parent-Student Links
          </div>
          <div style={{ padding: '10px 12px', borderRadius: '8px', color: '#615b70', fontSize: '13px' }}>
            Academic Levels & Groups
          </div>
          <div style={{ padding: '10px 12px', borderRadius: '8px', color: '#615b70', fontSize: '13px' }}>
            Subjects & Enrollments
          </div>
          <div style={{ padding: '10px 12px', borderRadius: '8px', color: '#615b70', fontSize: '13px' }}>
            Teacher Assignments
          </div>
          <div style={{ padding: '10px 12px', borderRadius: '8px', color: '#615b70', fontSize: '13px' }}>
            Academic Years & Terms
          </div>
          <div style={{ padding: '10px 12px', borderRadius: '8px', color: '#615b70', fontSize: '13px' }}>
            Institute Information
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
            <h2 style={{ margin: 0, fontSize: '24px', fontWeight: 800, color: '#282332' }}>Administrator Portal</h2>
            <p style={{ margin: '4px 0 0 0', color: '#777386', fontSize: '14px' }}>
              Member 1 Scope: Institute structure, role access, and academic configurations.
            </p>
          </div>
          <button style={{ background: '#7655C9', color: '#fff', border: 'none', borderRadius: '10px', padding: '10px 18px', fontWeight: 600, fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
            <UserPlus size={16} />
            <span>Create User Account</span>
          </button>
        </header>

        {/* Stats Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', marginBottom: '32px' }}>
          <div style={{ background: '#fff', padding: '20px', borderRadius: '14px', border: '1px solid #eae7f0' }}>
            <div style={{ color: '#777386', fontSize: '12px' }}>Total Students</div>
            <div style={{ fontSize: '26px', fontWeight: 800, color: '#282332', marginTop: '4px' }}>148</div>
          </div>
          <div style={{ background: '#fff', padding: '20px', borderRadius: '14px', border: '1px solid #eae7f0' }}>
            <div style={{ color: '#777386', fontSize: '12px' }}>Active Teachers</div>
            <div style={{ fontSize: '26px', fontWeight: 800, color: '#282332', marginTop: '4px' }}>14</div>
          </div>
          <div style={{ background: '#fff', padding: '20px', borderRadius: '14px', border: '1px solid #eae7f0' }}>
            <div style={{ color: '#777386', fontSize: '12px' }}>Linked Parents</div>
            <div style={{ fontSize: '26px', fontWeight: 800, color: '#282332', marginTop: '4px' }}>132</div>
          </div>
          <div style={{ background: '#fff', padding: '20px', borderRadius: '14px', border: '1px solid #eae7f0' }}>
            <div style={{ color: '#777386', fontSize: '12px' }}>Academic Groups</div>
            <div style={{ fontSize: '26px', fontWeight: 800, color: '#7655C9', marginTop: '4px' }}>8</div>
          </div>
        </div>
      </div>
    </div>
  );
}

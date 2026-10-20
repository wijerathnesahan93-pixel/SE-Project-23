'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { fetchAPI } from '../lib/api';
import { Shield, GraduationCap, Users, HeartHandshake, CheckCircle2, AlertCircle } from 'lucide-react';

export default function HomePage() {
  const [apiHealth, setApiHealth] = useState<{ status: string; database: string } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAPI<any>('/health')
      .then((res) => {
        if (res.success && res.data) {
          setApiHealth(res.data);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <main style={{ minHeight: '100vh', padding: '48px 24px', maxWidth: '1100px', margin: '0 auto' }}>
      <header style={{ textAlign: 'center', marginBottom: '48px' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
          <div style={{ width: '48px', height: '48px', borderRadius: '14px', background: '#7655C9', display: 'grid', placeItems: 'center', color: '#fff', fontWeight: 800, fontSize: '20px' }}>
            LPF
          </div>
          <h1 style={{ margin: 0, fontSize: '32px', fontWeight: 800, color: '#282332', letterSpacing: '-0.5px' }}>
            LPF IntelliLearn
          </h1>
        </div>
        <p style={{ margin: 0, color: '#777386', fontSize: '16px' }}>
          Centralized Learning and Academic Management Platform
        </p>

        <div style={{ marginTop: '20px', display: 'flex', justifyContent: 'center', gap: '12px' }}>
          <Link
            href="/login"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              background: '#7655C9',
              color: '#ffffff',
              padding: '12px 28px',
              borderRadius: '12px',
              fontWeight: 700,
              fontSize: '14px',
              textDecoration: 'none',
              boxShadow: '0 6px 16px rgba(118, 85, 201, 0.28)',
            }}
          >
            <span>Sign In to Your Account</span>
            <span>→</span>
          </Link>
        </div>

        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', marginTop: '16px', padding: '6px 14px', borderRadius: '20px', background: '#fff', border: '1px solid #eae7f0', fontSize: '12px' }}>
          {loading ? (
            <span style={{ color: '#777386' }}>Connecting to backend...</span>
          ) : apiHealth ? (
            <>
              <CheckCircle2 size={16} color="#25855A" />
              <span style={{ color: '#25855A', fontWeight: 600 }}>Backend API Online</span>
              <span style={{ color: '#9691a5' }}>•</span>
              <span style={{ color: apiHealth.database === 'connected' ? '#25855A' : '#C88724' }}>
                PostgreSQL: {apiHealth.database}
              </span>
            </>
          ) : (
            <>
              <AlertCircle size={16} color="#D95364" />
              <span style={{ color: '#D95364', fontWeight: 600 }}>Backend Offline (Port 4000)</span>
            </>
          )}
        </div>
      </header>

      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '20px' }}>
        {/* Administrator Portal */}
        <Link href="/admin" style={{ textDecoration: 'none' }}>
          <div className="portal-card" style={{ background: '#fff', borderRadius: '16px', border: '1px solid #eae7f0', padding: '28px 24px', transition: 'all 0.2s', cursor: 'pointer', height: '100%' }}>
            <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: '#F0EBFA', color: '#7655C9', display: 'grid', placeItems: 'center', marginBottom: '16px' }}>
              <Shield size={22} />
            </div>
            <h3 style={{ margin: '0 0 8px 0', fontSize: '18px', fontWeight: 700, color: '#282332' }}>Administrator</h3>
            <p style={{ margin: 0, color: '#777386', fontSize: '13px', lineHeight: 1.5 }}>
              Manage users, roles, institute info, custom academic levels & groups, subjects, and enrollments.
            </p>
          </div>
        </Link>

        {/* Teacher Portal */}
        <Link href="/teacher" style={{ textDecoration: 'none' }}>
          <div className="portal-card" style={{ background: '#fff', borderRadius: '16px', border: '1px solid #eae7f0', padding: '28px 24px', transition: 'all 0.2s', cursor: 'pointer', height: '100%' }}>
            <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: '#EEF1FF', color: '#6673CC', display: 'grid', placeItems: 'center', marginBottom: '16px' }}>
              <Users size={22} />
            </div>
            <h3 style={{ margin: '0 0 8px 0', fontSize: '18px', fontWeight: 700, color: '#282332' }}>Teacher Portal</h3>
            <p style={{ margin: 0, color: '#777386', fontSize: '13px', lineHeight: 1.5 }}>
              Assigned subjects, Learning Materials Library, Assignment creation (MCQ & Essay), marking, and exam marks.
            </p>
          </div>
        </Link>

        {/* Student Portal */}
        <Link href="/student" style={{ textDecoration: 'none' }}>
          <div className="portal-card" style={{ background: '#fff', borderRadius: '16px', border: '1px solid #eae7f0', padding: '28px 24px', transition: 'all 0.2s', cursor: 'pointer', height: '100%' }}>
            <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: '#F0EBFA', color: '#7655C9', display: 'grid', placeItems: 'center', marginBottom: '16px' }}>
              <GraduationCap size={22} />
            </div>
            <h3 style={{ margin: '0 0 8px 0', fontSize: '18px', fontWeight: 700, color: '#282332' }}>Student Portal</h3>
            <p style={{ margin: 0, color: '#777386', fontSize: '13px', lineHeight: 1.5 }}>
              Student Home Dashboard, enrolled subjects, assignments, topic analytics, attendance, and AI Assistant.
            </p>
          </div>
        </Link>

        {/* Parent Portal */}
        <Link href="/parent" style={{ textDecoration: 'none' }}>
          <div className="portal-card" style={{ background: '#fff', borderRadius: '16px', border: '1px solid #eae7f0', padding: '28px 24px', transition: 'all 0.2s', cursor: 'pointer', height: '100%' }}>
            <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: '#EAF5EE', color: '#25855A', display: 'grid', placeItems: 'center', marginBottom: '16px' }}>
              <HeartHandshake size={22} />
            </div>
            <h3 style={{ margin: '0 0 8px 0', fontSize: '18px', fontWeight: 700, color: '#282332' }}>Parent Portal</h3>
            <p style={{ margin: 0, color: '#777386', fontSize: '13px', lineHeight: 1.5 }}>
              Monitor linked children, coursework progress, physical exam marks, attendance, and released term reports.
            </p>
          </div>
        </Link>
      </section>
    </main>
  );
}

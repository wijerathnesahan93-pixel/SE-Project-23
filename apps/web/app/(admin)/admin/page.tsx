'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { fetchAPI } from '../../../lib/api';
import {
  LayoutDashboard,
  Users,
  Link as LinkIcon,
  Layers,
  BookOpen,
  Calendar,
  Building2,
  Bell,
  Search,
  ChevronDown,
  ArrowRight,
  LogOut,
  Menu,
  X,
  GraduationCap,
  School,
  CheckCircle2,
  Clock,
  Sparkles,
  AlertCircle,
} from 'lucide-react';

interface DashboardStats {
  students: { count: number; statusBadge: string; subtext: string };
  teachers: { count: number; statusBadge: string; subtext: string };
  parents: { count: number; statusBadge: string; subtext: string };
  groups: { count: string; statusBadge: string; subtext: string };
}

interface AcademicGroupItem {
  id: string;
  displayName: string;
  levelName: string;
  groupName: string;
  studentCount: number;
  presentCount: number;
  turnoutDisplay: string;
  statusDisplay: string;
}

interface ActivityItem {
  id: string;
  title: string;
  subtitle: string;
  type: string;
  created_at: string;
}

interface DashboardData {
  stats: DashboardStats;
  activePeriod: {
    yearName: string;
    termName: string;
    instituteName: string;
  };
  academicGroups: AcademicGroupItem[];
  recentActivities: ActivityItem[];
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [adminUser, setAdminUser] = useState<{ firstName: string; lastName: string; email: string }>({
    firstName: 'System',
    lastName: 'Administrator',
    email: 'admin@lpf.lk',
  });

  // Load real fresh data from PostgreSQL via API
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('lpf_auth_user');
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          setAdminUser(parsed);
        } catch {}
      }
    }

    async function loadDashboard() {
      try {
        const res = await fetchAPI<DashboardData>('/admin/dashboard-overview');
        if (res.success && res.data) {
          setData(res.data);
        } else {
          setError(res.error?.message || 'Failed to load real dashboard metrics.');
        }
      } catch (err: any) {
        setError(err.message || 'Connection error with API server.');
      } finally {
        setLoading(false);
      }
    }

    loadDashboard();
  }, []);

  const handleLogout = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('lpf_auth_token');
      localStorage.removeItem('lpf_auth_user');
    }
    router.push('/login');
  };

  const adminInitials = `${adminUser.firstName?.[0] || 'A'}${adminUser.lastName?.[0] || 'D'}`.toUpperCase();
  const adminDisplayName = `${adminUser.firstName} ${adminUser.lastName}`.trim() || 'A. Dharmasiri';

  // Format relative timestamp
  const getRelativeTime = (isoString?: string) => {
    if (!isoString) return 'Recent';
    const date = new Date(isoString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMin = Math.floor(diffMs / (1000 * 60));
    const diffHour = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHour / 24);

    if (diffMin < 2) return 'Just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    if (diffHour < 24) return `${diffHour}h ago`;
    return `${diffDay}d ago`;
  };

  return (
    <>
      {/* Scoped CSS for Clean Desktop & Mobile Responsiveness */}
      <style dangerouslySetInnerHTML={{ __html: `
        /* Reset and Container rules */
        .admin-page-root {
          display: flex;
          min-height: 100vh;
          background: #f7f6fa;
          font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          color: #282332;
        }

        /* Desktop Layout (>= 1024px) */
        @media (min-width: 1024px) {
          .admin-sidebar {
            width: 250px;
            background: #ffffff;
            border-right: 1px solid #eae7f0;
            padding: 22px 14px 18px 14px;
            display: flex;
            flex-direction: column;
            position: sticky;
            top: 0;
            height: 100vh;
            flex-shrink: 0;
            box-sizing: border-box;
            overflow-y: auto;
          }
          .admin-mobile-toggle, .admin-mobile-drawer, .admin-mobile-overlay {
            display: none !important;
          }
          .admin-main-wrap {
            flex: 1;
            min-width: 0;
            display: flex;
            flex-direction: column;
          }
          .admin-stats-grid {
            display: grid;
            grid-template-columns: repeat(4, 1fr);
            gap: 16px;
          }
          .admin-two-col-grid {
            display: grid;
            grid-template-columns: minmax(0, 1.9fr) minmax(320px, 1fr);
            gap: 20px;
            align-items: start;
          }
        }

        /* Mobile & Tablet (< 1024px) */
        @media (max-width: 1023px) {
          .admin-sidebar {
            display: none !important;
          }
          .admin-mobile-toggle {
            display: flex !important;
          }
          .admin-mobile-overlay {
            position: fixed;
            inset: 0;
            background: rgba(30, 24, 43, 0.45);
            backdrop-filter: blur(3px);
            z-index: 100;
          }
          .admin-mobile-drawer {
            position: fixed;
            top: 0;
            left: 0;
            bottom: 0;
            width: min(280px, 80vw);
            background: #ffffff;
            z-index: 110;
            box-shadow: 16px 0 36px rgba(0, 0, 0, 0.15);
            padding: 20px 14px;
            display: flex;
            flex-direction: column;
            box-sizing: border-box;
            animation: slideInLeft 0.2s ease-out;
          }
          .admin-main-wrap {
            width: 100%;
            min-width: 0;
            display: flex;
            flex-direction: column;
          }
          .admin-stats-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
            gap: 14px;
          }
          .admin-two-col-grid {
            display: flex;
            flex-direction: column;
            gap: 20px;
          }
          .admin-search-box {
            display: none !important;
          }
        }

        @keyframes slideInLeft {
          from { transform: translateX(-100%); }
          to { transform: translateX(0); }
        }

        /* Interactive card hover */
        .stat-card-hover {
          transition: transform 0.18s ease, box-shadow 0.18s ease;
        }
        .stat-card-hover:hover {
          transform: translateY(-2px);
          box-shadow: 0 8px 24px rgba(97, 35, 114, 0.08);
        }

        /* Clean action buttons */
        .shortcut-button {
          transition: background 0.15s ease, transform 0.1s ease;
        }
        .shortcut-button:hover {
          background: #f5edf7 !important;
          transform: translateX(3px);
        }
      `}} />

      <div className="admin-page-root">
        {/* ========================================================================= */}
        {/* DESKTOP SIDEBAR (Figma Match)                                             */}
        {/* ========================================================================= */}
        <aside className="admin-sidebar">
          {/* LPF IntelliLearn Brand Lockup */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '0 6px 20px', borderBottom: '1px solid #f0edf5' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '10px',
                background: '#612372',
                color: '#ffffff',
                display: 'grid',
                placeItems: 'center',
                fontWeight: 800,
                fontSize: '15px',
                flexShrink: 0,
                boxShadow: '0 4px 10px rgba(97, 35, 114, 0.25)',
              }}
            >
              LPF
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <strong style={{ fontSize: '15px', fontWeight: 800, color: '#1c1c1e', letterSpacing: '-0.3px', lineHeight: 1.2 }}>
                LPF IntelliLearn
              </strong>
              <span style={{ fontSize: '11px', color: '#8E8E93', fontWeight: 500 }}>
                Administrator Portal
              </span>
            </div>
          </div>

          {/* Sidebar Section Label */}
          <div
            style={{
              padding: '20px 8px 8px',
              fontSize: '10px',
              fontWeight: 800,
              color: '#9691a5',
              letterSpacing: '0.8px',
              textTransform: 'uppercase',
            }}
          >
            Administrator Menu
          </div>

          {/* Navigation Links */}
          <nav style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: 1 }}>
            {/* 1. Admin Dashboard (Active Item) */}
            <Link
              href="/admin"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '11px',
                padding: '9px 12px',
                borderRadius: '10px',
                textDecoration: 'none',
                fontSize: '13px',
                fontWeight: 650,
                background: '#f2e8f5',
                color: '#612372',
                border: '1px solid rgba(97, 35, 114, 0.18)',
              }}
            >
              <LayoutDashboard size={17} style={{ color: '#612372', flexShrink: 0 }} />
              <span>Admin Dashboard</span>
            </Link>

            {/* 2. User Management */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '11px',
                padding: '9px 12px',
                borderRadius: '9px',
                fontSize: '13px',
                fontWeight: 500,
                color: '#615b70',
                cursor: 'pointer',
              }}
              onClick={() => alert('User Management module will be configured next!')}
            >
              <Users size={17} style={{ color: '#827c91', flexShrink: 0 }} />
              <span>User Management</span>
            </div>

            {/* 3. Parent-Student Linking */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '11px',
                padding: '9px 12px',
                borderRadius: '9px',
                fontSize: '13px',
                fontWeight: 500,
                color: '#615b70',
                cursor: 'pointer',
              }}
              onClick={() => alert('Parent-Student Linking module will be configured next!')}
            >
              <LinkIcon size={17} style={{ color: '#827c91', flexShrink: 0 }} />
              <span>Parent-Student Linking</span>
            </div>

            {/* 4. Academic Levels and Groups */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '11px',
                padding: '9px 12px',
                borderRadius: '9px',
                fontSize: '13px',
                fontWeight: 500,
                color: '#615b70',
                cursor: 'pointer',
              }}
              onClick={() => alert('Academic Levels and Groups module will be configured next!')}
            >
              <Layers size={17} style={{ color: '#827c91', flexShrink: 0 }} />
              <span>Academic Levels and Groups</span>
            </div>

            {/* 5. Subjects and Assignments */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '11px',
                padding: '9px 12px',
                borderRadius: '9px',
                fontSize: '13px',
                fontWeight: 500,
                color: '#615b70',
                cursor: 'pointer',
              }}
              onClick={() => alert('Subjects and Assignments module will be configured next!')}
            >
              <BookOpen size={17} style={{ color: '#827c91', flexShrink: 0 }} />
              <span>Subjects and Assignments</span>
            </div>

            {/* 6. Academic Years and Terms */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '11px',
                padding: '9px 12px',
                borderRadius: '9px',
                fontSize: '13px',
                fontWeight: 500,
                color: '#615b70',
                cursor: 'pointer',
              }}
              onClick={() => alert('Academic Years and Terms module will be configured next!')}
            >
              <Calendar size={17} style={{ color: '#827c91', flexShrink: 0 }} />
              <span>Academic Years and Terms</span>
            </div>

            {/* 7. Institute Profile */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '11px',
                padding: '9px 12px',
                borderRadius: '9px',
                fontSize: '13px',
                fontWeight: 500,
                color: '#615b70',
                cursor: 'pointer',
              }}
              onClick={() => alert('Institute Profile module will be configured next!')}
            >
              <Building2 size={17} style={{ color: '#827c91', flexShrink: 0 }} />
              <span>Institute Profile</span>
            </div>

            {/* 8. Attendance, Reports and Notifications */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '11px',
                padding: '9px 12px',
                borderRadius: '9px',
                fontSize: '13px',
                fontWeight: 500,
                color: '#615b70',
                cursor: 'pointer',
              }}
              onClick={() => alert('Attendance, Reports and Notifications module will be configured next!')}
            >
              <Bell size={17} style={{ color: '#827c91', flexShrink: 0 }} />
              <span>Attendance, Reports and Notifications</span>
            </div>
          </nav>

          {/* Bottom Admin Profile Card */}
          <div
            style={{
              borderTop: '1px solid #f0edf5',
              paddingTop: '14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '9px', minWidth: 0 }}>
              <div
                style={{
                  width: '34px',
                  height: '34px',
                  borderRadius: '50%',
                  background: '#612372',
                  color: '#ffffff',
                  display: 'grid',
                  placeItems: 'center',
                  fontWeight: 700,
                  fontSize: '11.5px',
                  flexShrink: 0,
                }}
              >
                {adminInitials}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                <strong style={{ fontSize: '12px', color: '#1c1c1e', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {adminDisplayName}
                </strong>
                <span style={{ fontSize: '10px', color: '#8E8E93' }}>
                  System Administrator
                </span>
              </div>
            </div>

            <button
              onClick={handleLogout}
              title="Log out"
              style={{
                border: 'none',
                background: 'transparent',
                color: '#8E8E93',
                cursor: 'pointer',
                display: 'grid',
                placeItems: 'center',
                padding: '6px',
                borderRadius: '8px',
                transition: 'color 0.15s ease',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = '#d95364')}
              onMouseLeave={(e) => (e.currentTarget.style.color = '#8E8E93')}
            >
              <LogOut size={16} />
            </button>
          </div>
        </aside>

        {/* ========================================================================= */}
        {/* MOBILE DRAWER NAVIGATION                                                  */}
        {/* ========================================================================= */}
        {mobileMenuOpen && (
          <>
            <div className="admin-mobile-overlay" onClick={() => setMobileMenuOpen(false)} />
            <aside className="admin-mobile-drawer">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '16px', borderBottom: '1px solid #f0edf5' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#612372', color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: '13px' }}>
                    LPF
                  </div>
                  <strong style={{ fontSize: '14px', color: '#1c1c1e' }}>Administrator</strong>
                </div>
                <button
                  onClick={() => setMobileMenuOpen(false)}
                  style={{ border: 'none', background: '#f5edf7', color: '#612372', width: '30px', height: '30px', borderRadius: '6px', cursor: 'pointer', display: 'grid', placeItems: 'center' }}
                >
                  <X size={18} />
                </button>
              </div>

              <nav style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '16px', flex: 1, overflowY: 'auto' }}>
                <div style={{ padding: '10px 12px', borderRadius: '8px', background: '#f2e8f5', color: '#612372', fontWeight: 700, fontSize: '13px' }}>
                  Admin Dashboard
                </div>
                <div style={{ padding: '10px 12px', fontSize: '13px', color: '#615b70' }}>User Management</div>
                <div style={{ padding: '10px 12px', fontSize: '13px', color: '#615b70' }}>Parent-Student Linking</div>
                <div style={{ padding: '10px 12px', fontSize: '13px', color: '#615b70' }}>Academic Levels and Groups</div>
                <div style={{ padding: '10px 12px', fontSize: '13px', color: '#615b70' }}>Subjects and Assignments</div>
                <div style={{ padding: '10px 12px', fontSize: '13px', color: '#615b70' }}>Institute Profile</div>
              </nav>

              <button
                onClick={handleLogout}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  border: 'none',
                  background: '#fdf2f3',
                  color: '#d95364',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  marginTop: 'auto',
                }}
              >
                <LogOut size={16} />
                <span>Log out</span>
              </button>
            </aside>
          </>
        )}

        {/* ========================================================================= */}
        {/* MAIN WORKSPACE WRAPPER                                                    */}
        {/* ========================================================================= */}
        <div className="admin-main-wrap">
          {/* Top Header Bar */}
          <header
            style={{
              height: '66px',
              background: '#ffffff',
              borderBottom: '1px solid #eae7f0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0 clamp(16px, 2.8vw, 32px)',
              position: 'sticky',
              top: 0,
              zIndex: 40,
              gap: '12px',
            }}
          >
            {/* Left: Mobile Toggle + Breadcrumb */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
              <button
                className="admin-mobile-toggle"
                onClick={() => setMobileMenuOpen(true)}
                style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '8px',
                  border: '1px solid #eae7f0',
                  background: '#ffffff',
                  display: 'grid',
                  placeItems: 'center',
                  cursor: 'pointer',
                  color: '#1c1c1e',
                }}
              >
                <Menu size={18} />
              </button>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: '#8E8E93' }}>
                <span style={{ color: '#8E8E93', whiteSpace: 'nowrap' }}>Administrator Portal</span>
                <span style={{ color: '#d2ccd8' }}>/</span>
                <strong style={{ color: '#1c1c1e', fontWeight: 700, whiteSpace: 'nowrap' }}>Admin Dashboard</strong>
              </div>
            </div>

            {/* Right: Search, Period Pill, Notification, User Pill */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0 }}>
              {/* Search Box */}
              <div
                className="admin-search-box"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  background: '#f7f6fa',
                  padding: '7px 14px',
                  borderRadius: '10px',
                  border: '1px solid #eae7f0',
                  width: '260px',
                }}
              >
                <Search size={15} color="#9691a5" />
                <input
                  type="text"
                  placeholder="Search users, groups, terms..."
                  style={{
                    border: 'none',
                    background: 'transparent',
                    outline: 'none',
                    fontSize: '12.5px',
                    color: '#282332',
                    width: '100%',
                  }}
                />
              </div>

              {/* Active Period Chip (Real Data) */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 14px',
                  borderRadius: '20px',
                  background: '#ffffff',
                  border: '1px solid #e2dbe6',
                  fontSize: '12.5px',
                  fontWeight: 650,
                  color: '#282332',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.02)',
                  whiteSpace: 'nowrap',
                }}
              >
                <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#25855A' }} />
                <span>
                  {data?.activePeriod ? `2026 - ${data.activePeriod.termName}` : '2026 - Term 1'}
                </span>
              </div>

              {/* Notification Bell */}
              <button
                style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '10px',
                  border: '1px solid #eae7f0',
                  background: '#ffffff',
                  display: 'grid',
                  placeItems: 'center',
                  cursor: 'pointer',
                  color: '#615b70',
                  position: 'relative',
                }}
              >
                <Bell size={17} />
                <span style={{ position: 'absolute', top: '7px', right: '7px', width: '7px', height: '7px', borderRadius: '50%', background: '#d95364', border: '1.5px solid #fff' }} />
              </button>

              {/* Admin Profile Dropdown Pill */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '4px 10px 4px 5px',
                  borderRadius: '24px',
                  background: '#ffffff',
                  border: '1px solid #eae7f0',
                  cursor: 'pointer',
                }}
              >
                <div
                  style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '50%',
                    background: '#612372',
                    color: '#ffffff',
                    display: 'grid',
                    placeItems: 'center',
                    fontWeight: 700,
                    fontSize: '11px',
                  }}
                >
                  {adminInitials}
                </div>
                <span style={{ fontSize: '12.5px', fontWeight: 650, color: '#1c1c1e', whiteSpace: 'nowrap' }}>
                  {adminDisplayName} (Admin)
                </span>
                <ChevronDown size={14} color="#8E8E93" />
              </div>
            </div>
          </header>

          {/* Scrollable Dashboard Body */}
          <main
            style={{
              padding: 'clamp(18px, 2.5vh, 28px) clamp(16px, 2.8vw, 32px)',
              maxWidth: '1440px',
              width: '100%',
              margin: '0 auto',
              boxSizing: 'border-box',
              display: 'flex',
              flexDirection: 'column',
              gap: '22px',
            }}
          >
            {/* Title Row with Institute Status Badge */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '12px',
              }}
            >
              <div>
                <h1
                  style={{
                    margin: 0,
                    fontSize: 'clamp(21px, 2.5vw, 25px)',
                    fontWeight: 800,
                    color: '#111111',
                    letterSpacing: '-0.3px',
                    lineHeight: 1.2,
                  }}
                >
                  Academy Administration Overview
                </h1>
                <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#8E8E93' }}>
                  Institutional summary of enrolled students, faculty allocations, RFID turnstile check-ins, and academic streams.
                </p>
              </div>

              {/* Right Purple Academic Year Active Badge */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '7px 16px',
                  borderRadius: '20px',
                  background: '#f2e8f5',
                  color: '#612372',
                  fontSize: '12.5px',
                  fontWeight: 650,
                  border: '1px solid rgba(97, 35, 114, 0.15)',
                }}
              >
                <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#25855A' }} />
                <span>
                  {data?.activePeriod ? `${data.activePeriod.instituteName} - ${data.activePeriod.yearName} Active` : 'LPF Academy - Academic Year 2026 Active'}
                </span>
              </div>
            </div>

            {/* Error Banner (if any) */}
            {error && (
              <div
                style={{
                  padding: '12px 16px',
                  borderRadius: '12px',
                  background: '#fdecec',
                  border: '1px solid #f5c6c6',
                  color: '#d93838',
                  fontSize: '13px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <AlertCircle size={16} />
                <span>{error}</span>
              </div>
            )}

            {/* ========================================================================= */}
            {/* 4 STATS CARDS ROW (100% Real Fresh Data from PostgreSQL)                 */}
            {/* ========================================================================= */}
            <div className="admin-stats-grid">
              {/* Card 1: Students */}
              <div
                className="stat-card-hover"
                style={{
                  background: '#ffffff',
                  borderRadius: '18px',
                  padding: '20px',
                  border: '1px solid #eae7f0',
                  boxShadow: '0 2px 8px rgba(0, 0, 0, 0.02)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '10px',
                        background: '#f2e8f5',
                        color: '#612372',
                        display: 'grid',
                        placeItems: 'center',
                      }}
                    >
                      <Users size={18} />
                    </div>
                    <span style={{ fontSize: '13px', fontWeight: 600, color: '#8E8E93' }}>Students</span>
                  </div>
                  <span
                    style={{
                      padding: '3px 9px',
                      borderRadius: '12px',
                      background: '#eaf6ef',
                      color: '#218358',
                      fontSize: '11px',
                      fontWeight: 700,
                    }}
                  >
                    {data?.stats?.students?.statusBadge || '100% Active'}
                  </span>
                </div>

                <div style={{ fontSize: '28px', fontWeight: 800, color: '#111111', letterSpacing: '-0.5px' }}>
                  {loading ? '...' : data?.stats?.students?.count ?? 0}
                </div>

                <div style={{ fontSize: '11.5px', color: '#8E8E93' }}>
                  {data?.stats?.students?.subtext || 'Across custom academic groups'}
                </div>
              </div>

              {/* Card 2: Teachers */}
              <div
                className="stat-card-hover"
                style={{
                  background: '#ffffff',
                  borderRadius: '18px',
                  padding: '20px',
                  border: '1px solid #eae7f0',
                  boxShadow: '0 2px 8px rgba(0, 0, 0, 0.02)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '10px',
                        background: '#fff3e4',
                        color: '#c88724',
                        display: 'grid',
                        placeItems: 'center',
                      }}
                    >
                      <School size={18} />
                    </div>
                    <span style={{ fontSize: '13px', fontWeight: 600, color: '#8E8E93' }}>Teachers</span>
                  </div>
                  <span
                    style={{
                      padding: '3px 9px',
                      borderRadius: '12px',
                      background: '#fff3e4',
                      color: '#c88724',
                      fontSize: '11px',
                      fontWeight: 700,
                    }}
                  >
                    {data?.stats?.teachers?.statusBadge || 'All Allocated'}
                  </span>
                </div>

                <div style={{ fontSize: '28px', fontWeight: 800, color: '#111111', letterSpacing: '-0.5px' }}>
                  {loading ? '...' : data?.stats?.teachers?.count ?? 0}
                </div>

                <div style={{ fontSize: '11.5px', color: '#8E8E93' }}>
                  {data?.stats?.teachers?.subtext || 'Teacher to Subject to Group mapping'}
                </div>
              </div>

              {/* Card 3: Parents */}
              <div
                className="stat-card-hover"
                style={{
                  background: '#ffffff',
                  borderRadius: '18px',
                  padding: '20px',
                  border: '1px solid #eae7f0',
                  boxShadow: '0 2px 8px rgba(0, 0, 0, 0.02)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '10px',
                        background: '#eaf5ee',
                        color: '#25855a',
                        display: 'grid',
                        placeItems: 'center',
                      }}
                    >
                      <Users size={18} />
                    </div>
                    <span style={{ fontSize: '13px', fontWeight: 600, color: '#8E8E93' }}>Parents</span>
                  </div>
                  <span
                    style={{
                      padding: '3px 9px',
                      borderRadius: '12px',
                      background: '#eaf6ef',
                      color: '#218358',
                      fontSize: '11px',
                      fontWeight: 700,
                    }}
                  >
                    {data?.stats?.parents?.statusBadge || '100% Linked'}
                  </span>
                </div>

                <div style={{ fontSize: '28px', fontWeight: 800, color: '#111111', letterSpacing: '-0.5px' }}>
                  {loading ? '...' : data?.stats?.parents?.count ?? 0}
                </div>

                <div style={{ fontSize: '11.5px', color: '#8E8E93' }}>
                  {data?.stats?.parents?.subtext || 'Parent-student relationships active'}
                </div>
              </div>

              {/* Card 4: Academic Levels & Groups */}
              <div
                className="stat-card-hover"
                style={{
                  background: '#ffffff',
                  borderRadius: '18px',
                  padding: '20px',
                  border: '1px solid #eae7f0',
                  boxShadow: '0 2px 8px rgba(0, 0, 0, 0.02)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '10px',
                        background: '#f2e8f5',
                        color: '#612372',
                        display: 'grid',
                        placeItems: 'center',
                      }}
                    >
                      <Layers size={18} />
                    </div>
                    <span style={{ fontSize: '13px', fontWeight: 600, color: '#8E8E93' }}>Academic Groups</span>
                  </div>
                  <span
                    style={{
                      padding: '3px 9px',
                      borderRadius: '12px',
                      background: '#f2e8f5',
                      color: '#612372',
                      fontSize: '11px',
                      fontWeight: 700,
                    }}
                  >
                    {data?.stats?.groups?.statusBadge || 'Configured'}
                  </span>
                </div>

                <div style={{ fontSize: '28px', fontWeight: 800, color: '#612372', letterSpacing: '-0.5px' }}>
                  {loading ? '...' : data?.stats?.groups?.count || '0 Groups'}
                </div>

                <div style={{ fontSize: '11.5px', color: '#8E8E93' }}>
                  {data?.stats?.groups?.subtext || 'Custom academy naming scheme'}
                </div>
              </div>
            </div>

            {/* ========================================================================= */}
            {/* TWO-COLUMN SPLIT: Attendance Table (Left) & Activity + Modules (Right)    */}
            {/* ========================================================================= */}
            <div className="admin-two-col-grid">
              
              {/* LEFT COLUMN: Attendance by Academic Level and Group Table */}
              <div
                style={{
                  background: '#ffffff',
                  borderRadius: '20px',
                  border: '1px solid #eae7f0',
                  padding: '22px 24px',
                  boxShadow: '0 2px 8px rgba(0, 0, 0, 0.02)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '16px',
                }}
              >
                <div>
                  <h2
                    style={{
                      margin: 0,
                      fontSize: '18px',
                      fontWeight: 800,
                      color: '#111111',
                      letterSpacing: '-0.2px',
                    }}
                  >
                    Attendance by Academic Level and Group
                  </h2>
                </div>

                {/* Table with Horizontal Scroll container for Mobile */}
                <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch', width: '100%' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '540px' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid #eae7f0', color: '#8E8E93', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.6px' }}>
                        <th style={{ padding: '10px 12px 10px 0', fontWeight: 700 }}>Academic Group</th>
                        <th style={{ padding: '10px 12px', fontWeight: 700 }}>Students</th>
                        <th style={{ padding: '10px 12px', fontWeight: 700 }}>Turnout</th>
                        <th style={{ padding: '10px 12px', fontWeight: 700 }}>Term Average</th>
                        <th style={{ padding: '10px 0 10px 12px', fontWeight: 700, textAlign: 'right' }}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data?.academicGroups && data.academicGroups.length > 0 ? (
                        data.academicGroups.map((group) => (
                          <tr
                            key={group.id}
                            style={{
                              borderBottom: '1px solid #f5f2f8',
                              fontSize: '13px',
                              color: '#1c1c1e',
                            }}
                          >
                            <td style={{ padding: '14px 12px 14px 0' }}>
                              <div style={{ fontWeight: 700, color: '#111111' }}>{group.displayName}</div>
                              <div style={{ fontSize: '11px', color: '#8E8E93', marginTop: '2px' }}>
                                {group.levelName} Faculty Stream
                              </div>
                            </td>
                            <td style={{ padding: '14px 12px', fontWeight: 650, color: '#282332' }}>
                              {group.studentCount} Student{group.studentCount === 1 ? '' : 's'}
                            </td>
                            <td style={{ padding: '14px 12px' }}>
                              <span style={{ fontWeight: 700, color: group.presentCount > 0 ? '#218358' : '#8E8E93' }}>
                                {group.turnoutDisplay}
                              </span>
                            </td>
                            <td style={{ padding: '14px 12px' }}>
                              <span
                                style={{
                                  padding: '3px 8px',
                                  borderRadius: '6px',
                                  fontSize: '11.5px',
                                  fontWeight: 650,
                                  background: group.studentCount > 0 ? '#eaf6ef' : '#f5f4f7',
                                  color: group.studentCount > 0 ? '#218358' : '#8E8E93',
                                }}
                              >
                                {group.statusDisplay}
                              </span>
                            </td>
                            <td style={{ padding: '14px 0 14px 12px', textAlign: 'right' }}>
                              <button
                                onClick={() => alert(`Group details for ${group.displayName}`)}
                                style={{
                                  padding: '5px 14px',
                                  borderRadius: '8px',
                                  border: '1px solid #dcd3e3',
                                  background: '#ffffff',
                                  color: '#612372',
                                  fontSize: '12px',
                                  fontWeight: 650,
                                  cursor: 'pointer',
                                  transition: 'background 0.15s ease',
                                }}
                                onMouseEnter={(e) => (e.currentTarget.style.background = '#f7f2f9')}
                                onMouseLeave={(e) => (e.currentTarget.style.background = '#ffffff')}
                              >
                                Details
                              </button>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={5} style={{ padding: '24px 0', textAlign: 'center', color: '#8E8E93', fontSize: '13px' }}>
                            {loading ? 'Loading academic groups...' : 'No academic groups configured in database yet.'}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Table Footer Link */}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    paddingTop: '8px',
                    fontSize: '12px',
                    color: '#8E8E93',
                    borderTop: '1px solid #f5f2f8',
                  }}
                >
                  <span>
                    Showing {data?.academicGroups?.length || 0} of {data?.academicGroups?.length || 0} custom academic levels and groups
                  </span>
                  <span
                    style={{ color: '#612372', fontWeight: 650, cursor: 'pointer' }}
                    onClick={() => alert('Manage all academic groups')}
                  >
                    Manage All Groups →
                  </span>
                </div>
              </div>

              {/* RIGHT COLUMN: Recent Administrative Activity + Authorized Modules */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                
                {/* 1. Recent Administrative Activity Card */}
                <div
                  style={{
                    background: '#ffffff',
                    borderRadius: '20px',
                    border: '1px solid #eae7f0',
                    padding: '22px',
                    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.02)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '14px',
                  }}
                >
                  <div>
                    <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#111111' }}>
                      Recent Administrative Activity
                    </h3>
                    <p style={{ margin: '3px 0 0 0', fontSize: '11.5px', color: '#8E8E93' }}>
                      Institutional event and user governance audit
                    </p>
                  </div>

                  {/* Activity Events List (from PostgreSQL) */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {data?.recentActivities && data.recentActivities.length > 0 ? (
                      data.recentActivities.map((act, idx) => {
                        const dotColor = idx === 0 ? '#25855A' : idx === 1 ? '#612372' : idx === 2 ? '#C88724' : '#612372';
                        return (
                          <div key={act.id + idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                            <div
                              style={{
                                width: '8px',
                                height: '8px',
                                borderRadius: '50%',
                                background: dotColor,
                                marginTop: '5px',
                                flexShrink: 0,
                              }}
                            />
                            <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#1c1c1e', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {act.title}
                                </span>
                                <span style={{ fontSize: '11px', color: '#8E8E93', flexShrink: 0, marginLeft: '6px' }}>
                                  {getRelativeTime(act.created_at)}
                                </span>
                              </div>
                              <span style={{ fontSize: '11px', color: '#8E8E93', marginTop: '2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {act.subtitle}
                              </span>
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div style={{ fontSize: '12px', color: '#8E8E93', padding: '10px 0' }}>
                        No audit events recorded yet.
                      </div>
                    )}
                  </div>

                  {/* View Full Audit Log Button */}
                  <button
                    onClick={() => alert('Full Audit Log viewer')}
                    style={{
                      width: '100%',
                      padding: '9px',
                      borderRadius: '10px',
                      border: '1px solid #eae7f0',
                      background: '#faf9fc',
                      color: '#612372',
                      fontSize: '12.5px',
                      fontWeight: 650,
                      cursor: 'pointer',
                      marginTop: '4px',
                      transition: 'background 0.15s ease',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = '#f2e8f5')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = '#faf9fc')}
                  >
                    View Full Audit Log →
                  </button>
                </div>

                {/* 2. Authorized Administrative Modules Card */}
                <div
                  style={{
                    background: '#ffffff',
                    borderRadius: '20px',
                    border: '1px solid #eae7f0',
                    padding: '22px',
                    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.02)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '14px',
                  }}
                >
                  <div>
                    <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#111111' }}>
                      Authorized Administrative Modules
                    </h3>
                    <p style={{ margin: '3px 0 0 0', fontSize: '11.5px', color: '#8E8E93' }}>
                      Direct shortcuts to active administrative workflows
                    </p>
                  </div>

                  {/* Shortcuts List */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <button
                      className="shortcut-button"
                      onClick={() => alert('Shortcut to User Management module')}
                      style={{
                        width: '100%',
                        padding: '11px 14px',
                        borderRadius: '10px',
                        border: '1px solid #f0edf5',
                        background: '#faf9fc',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontSize: '12.5px',
                        fontWeight: 600,
                        color: '#282332',
                        cursor: 'pointer',
                        textAlign: 'left',
                      }}
                    >
                      <span>User Management (Students, Teachers, Parents)</span>
                      <ArrowRight size={14} color="#8E8E93" />
                    </button>

                    <button
                      className="shortcut-button"
                      onClick={() => alert('Shortcut to Allocations module')}
                      style={{
                        width: '100%',
                        padding: '11px 14px',
                        borderRadius: '10px',
                        border: '1px solid #f0edf5',
                        background: '#faf9fc',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontSize: '12.5px',
                        fontWeight: 600,
                        color: '#282332',
                        cursor: 'pointer',
                        textAlign: 'left',
                      }}
                    >
                      <span>Teacher to Subject to Group Allocations</span>
                      <ArrowRight size={14} color="#8E8E93" />
                    </button>

                    <button
                      className="shortcut-button"
                      onClick={() => alert('Shortcut to Institute Profile module')}
                      style={{
                        width: '100%',
                        padding: '11px 14px',
                        borderRadius: '10px',
                        border: '1px solid #f0edf5',
                        background: '#faf9fc',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontSize: '12.5px',
                        fontWeight: 600,
                        color: '#282332',
                        cursor: 'pointer',
                        textAlign: 'left',
                      }}
                    >
                      <span>Institute Profile (PDF Report Letterhead)</span>
                      <ArrowRight size={14} color="#8E8E93" />
                    </button>

                    <button
                      className="shortcut-button"
                      onClick={() => alert('Shortcut to Attendance, Reports and Notifications module')}
                      style={{
                        width: '100%',
                        padding: '11px 14px',
                        borderRadius: '10px',
                        border: '1px solid #e7d8ed',
                        background: '#f8f2fa',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontSize: '12.5px',
                        fontWeight: 650,
                        color: '#612372',
                        cursor: 'pointer',
                        textAlign: 'left',
                      }}
                    >
                      <span>Attendance, Reports and Notifications</span>
                      <ArrowRight size={14} color="#612372" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </main>
        </div>
      </div>
    </>
  );
}
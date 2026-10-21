'use client';

import React, { useState } from 'react';
import PortalShell, { NavItem } from '../../../components/PortalShell';
import {
  Users,
  UserPlus,
  School,
  BookOpen,
  Calendar,
  Settings,
  ShieldCheck,
  Link as LinkIcon,
  CheckCircle2,
  Search,
  Filter,
  MoreVertical,
  ChevronRight,
} from 'lucide-react';

const ADMIN_NAV_ITEMS: NavItem[] = [
  { label: 'User Management', href: '/admin', icon: Users, badge: '4' },
  { label: 'Parent-Student Links', href: '/admin#links', icon: LinkIcon },
  { label: 'Academic Levels & Groups', href: '/admin#structure', icon: School },
  { label: 'Subjects & Enrollments', href: '/admin#subjects', icon: BookOpen },
  { label: 'Teacher Assignments', href: '/admin#teachers', icon: Users },
  { label: 'Academic Years & Terms', href: '/admin#terms', icon: Calendar },
  { label: 'Institute Information', href: '/admin#settings', icon: Settings },
];

export default function AdminPortalPage() {
  const [activeTab, setActiveTab] = useState<'users' | 'academic' | 'settings'>('users');
  const [searchQuery, setSearchQuery] = useState('');

  // Demo user data matching seeded database accounts
  const demoUsers = [
    { id: '1', name: 'Dr. Administrator', email: 'admin@lpf.lk', role: 'ADMIN', status: 'Active', badgeColor: '#612372' },
    { id: '2', name: 'Mr. Teacher Perera', email: 'teacher@lpf.lk', role: 'TEACHER', status: 'Active', badgeColor: '#25855A' },
    { id: '3', name: 'Sahan Navoda', email: 'student@lpf.lk', role: 'STUDENT', status: 'Active', badgeColor: '#7655C9' },
    { id: '4', name: 'Mr. Kamal Navoda', email: 'parent@lpf.lk', role: 'PARENT', status: 'Active', badgeColor: '#C88724' },
  ];

  return (
    <PortalShell
      roleTitle="IntelliLearn"
      roleBadge="Administrator Portal"
      roleThemeColor="#612372"
      navItems={ADMIN_NAV_ITEMS}
      userProfile={{ name: 'System Admin', subtext: 'Super Administrator', initials: 'AD' }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
        {/* Header Action Row */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '16px',
          }}
        >
          <div>
            <h1
              style={{
                margin: 0,
                fontSize: 'clamp(20px, 3vw, 26px)',
                fontWeight: 800,
                color: '#282332',
                letterSpacing: '-0.3px',
              }}
            >
              Administrator Workspace
            </h1>
            <p
              style={{
                margin: '4px 0 0 0',
                fontSize: 'clamp(12px, 1.8vw, 13.5px)',
                color: '#777386',
              }}
            >
              Member 1 Scope: Institute structure, role access, and academic configurations.
            </p>
          </div>

          {/* Action Buttons */}
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button
              onClick={() => alert('New user registration dialog')}
              style={{
                minHeight: '42px',
                padding: '0 18px',
                borderRadius: '10px',
                background: '#612372',
                color: '#ffffff',
                border: 'none',
                fontWeight: 650,
                fontSize: '13px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                boxShadow: '0 4px 12px rgba(97, 35, 114, 0.2)',
              }}
            >
              <UserPlus size={16} />
              <span>Create User Account</span>
            </button>
          </div>
        </div>

        {/* Responsive Stats Grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(clamp(150px, 22vw, 240px), 1fr))',
            gap: 'clamp(12px, 2vw, 18px)',
          }}
        >
          {/* Card 1 */}
          <div
            style={{
              background: '#ffffff',
              borderRadius: '16px',
              padding: '18px 20px',
              border: '1px solid #eae7f0',
              boxShadow: '0 2px 6px rgba(0, 0, 0, 0.02)',
            }}
          >
            <div style={{ fontSize: '12px', fontWeight: 600, color: '#777386' }}>Total Students</div>
            <div style={{ fontSize: 'clamp(24px, 3.5vw, 28px)', fontWeight: 800, color: '#282332', marginTop: '4px' }}>
              148
            </div>
            <div style={{ fontSize: '11px', color: '#25855A', marginTop: '4px', fontWeight: 600 }}>
              +12 this term
            </div>
          </div>

          {/* Card 2 */}
          <div
            style={{
              background: '#ffffff',
              borderRadius: '16px',
              padding: '18px 20px',
              border: '1px solid #eae7f0',
              boxShadow: '0 2px 6px rgba(0, 0, 0, 0.02)',
            }}
          >
            <div style={{ fontSize: '12px', fontWeight: 600, color: '#777386' }}>Active Teachers</div>
            <div style={{ fontSize: 'clamp(24px, 3.5vw, 28px)', fontWeight: 800, color: '#282332', marginTop: '4px' }}>
              14
            </div>
            <div style={{ fontSize: '11px', color: '#777386', marginTop: '4px' }}>
              All profiles verified
            </div>
          </div>

          {/* Card 3 */}
          <div
            style={{
              background: '#ffffff',
              borderRadius: '16px',
              padding: '18px 20px',
              border: '1px solid #eae7f0',
              boxShadow: '0 2px 6px rgba(0, 0, 0, 0.02)',
            }}
          >
            <div style={{ fontSize: '12px', fontWeight: 600, color: '#777386' }}>Linked Parents</div>
            <div style={{ fontSize: 'clamp(24px, 3.5vw, 28px)', fontWeight: 800, color: '#282332', marginTop: '4px' }}>
              132
            </div>
            <div style={{ fontSize: '11px', color: '#25855A', marginTop: '4px', fontWeight: 600 }}>
              89% linked rate
            </div>
          </div>

          {/* Card 4 */}
          <div
            style={{
              background: '#ffffff',
              borderRadius: '16px',
              padding: '18px 20px',
              border: '1px solid #eae7f0',
              boxShadow: '0 2px 6px rgba(0, 0, 0, 0.02)',
            }}
          >
            <div style={{ fontSize: '12px', fontWeight: 600, color: '#777386' }}>Academic Groups</div>
            <div style={{ fontSize: 'clamp(24px, 3.5vw, 28px)', fontWeight: 800, color: '#612372', marginTop: '4px' }}>
              8
            </div>
            <div style={{ fontSize: '11px', color: '#777386', marginTop: '4px' }}>
              Academic Year 2026
            </div>
          </div>
        </div>

        {/* Tab Navigation Controls */}
        <div
          style={{
            display: 'flex',
            gap: '8px',
            borderBottom: '1px solid #eae7f0',
            paddingBottom: '10px',
            overflowX: 'auto',
            WebkitOverflowScrolling: 'touch',
          }}
        >
          <button
            onClick={() => setActiveTab('users')}
            style={{
              padding: '8px 16px',
              borderRadius: '8px',
              border: 'none',
              fontSize: '13px',
              fontWeight: 650,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              background: activeTab === 'users' ? '#f0ebfa' : 'transparent',
              color: activeTab === 'users' ? '#612372' : '#777386',
            }}
          >
            User Accounts & Roles
          </button>
          <button
            onClick={() => setActiveTab('academic')}
            style={{
              padding: '8px 16px',
              borderRadius: '8px',
              border: 'none',
              fontSize: '13px',
              fontWeight: 650,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              background: activeTab === 'academic' ? '#f0ebfa' : 'transparent',
              color: activeTab === 'academic' ? '#612372' : '#777386',
            }}
          >
            Academic Structure (Grades & Subjects)
          </button>
          <button
            onClick={() => setActiveTab('settings')}
            style={{
              padding: '8px 16px',
              borderRadius: '8px',
              border: 'none',
              fontSize: '13px',
              fontWeight: 650,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              background: activeTab === 'settings' ? '#f0ebfa' : 'transparent',
              color: activeTab === 'settings' ? '#612372' : '#777386',
            }}
          >
            Institute Information
          </button>
        </div>

        {/* Tab Content: Users Management */}
        {activeTab === 'users' && (
          <div
            style={{
              background: '#ffffff',
              borderRadius: '16px',
              border: '1px solid #eae7f0',
              overflow: 'hidden',
              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.02)',
            }}
          >
            {/* Table Search & Filter Bar */}
            <div
              style={{
                padding: '16px 20px',
                borderBottom: '1px solid #f0edf5',
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '12px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  background: '#f7f6fa',
                  padding: '8px 14px',
                  borderRadius: '10px',
                  border: '1px solid #eae7f0',
                  width: 'min(320px, 100%)',
                }}
              >
                <Search size={15} color="#9691a5" />
                <input
                  type="text"
                  placeholder="Search user by name or email..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    outline: 'none',
                    fontSize: '13px',
                    width: '100%',
                    color: '#282332',
                  }}
                />
              </div>

              <div style={{ fontSize: '12px', color: '#777386', fontWeight: 500 }}>
                Showing 4 registered accounts
              </div>
            </div>

            {/* Responsive Table Container (Horizontal Scroll on Mobile) */}
            <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch', width: '100%' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '600px' }}>
                <thead>
                  <tr style={{ background: '#faf9fc', borderBottom: '1px solid #eae7f0', color: '#777386', fontSize: '12px' }}>
                    <th style={{ padding: '12px 20px', fontWeight: 650 }}>User Name</th>
                    <th style={{ padding: '12px 20px', fontWeight: 650 }}>Email Address</th>
                    <th style={{ padding: '12px 20px', fontWeight: 650 }}>System Role</th>
                    <th style={{ padding: '12px 20px', fontWeight: 650 }}>Status</th>
                    <th style={{ padding: '12px 20px', fontWeight: 650, textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {demoUsers.map((user) => (
                    <tr
                      key={user.id}
                      style={{
                        borderBottom: '1px solid #f5f2f8',
                        fontSize: '13px',
                        color: '#282332',
                      }}
                    >
                      <td style={{ padding: '14px 20px', fontWeight: 600 }}>{user.name}</td>
                      <td style={{ padding: '14px 20px', color: '#615b70' }}>{user.email}</td>
                      <td style={{ padding: '14px 20px' }}>
                        <span
                          style={{
                            padding: '4px 10px',
                            borderRadius: '6px',
                            fontSize: '11px',
                            fontWeight: 700,
                            background: '#f4edf7',
                            color: user.badgeColor,
                          }}
                        >
                          {user.role}
                        </span>
                      </td>
                      <td style={{ padding: '14px 20px' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: '#25855A', fontSize: '12px', fontWeight: 600 }}>
                          <CheckCircle2 size={13} />
                          {user.status}
                        </span>
                      </td>
                      <td style={{ padding: '14px 20px', textAlign: 'right' }}>
                        <button
                          onClick={() => alert(`Managing permissions for ${user.email}`)}
                          style={{
                            border: '1px solid #eae7f0',
                            background: '#ffffff',
                            borderRadius: '8px',
                            padding: '6px 12px',
                            fontSize: '12px',
                            fontWeight: 600,
                            color: '#615b70',
                            cursor: 'pointer',
                          }}
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab Content: Academic Structure */}
        {activeTab === 'academic' && (
          <div
            style={{
              background: '#ffffff',
              borderRadius: '16px',
              border: '1px solid #eae7f0',
              padding: '24px',
            }}
          >
            <h3 style={{ margin: '0 0 12px 0', fontSize: '16px', fontWeight: 700, color: '#282332' }}>
              Academic Year 2026 Structure
            </h3>
            <p style={{ margin: '0 0 20px 0', fontSize: '13px', color: '#777386' }}>
              Configure custom academic levels (e.g. Grade 10) and division groups (e.g. Group A).
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px' }}>
              <div style={{ border: '1px solid #eae7f0', borderRadius: '12px', padding: '16px', background: '#faf9fc' }}>
                <div style={{ fontWeight: 700, fontSize: '14px', color: '#282332' }}>Grade 10 - Group A</div>
                <div style={{ fontSize: '12px', color: '#777386', marginTop: '4px' }}>32 Enrolled Students</div>
                <div style={{ fontSize: '11.5px', color: '#612372', marginTop: '8px', fontWeight: 600 }}>
                  Subjects: Physics, Chemistry, Mathematics
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab Content: Institute Settings */}
        {activeTab === 'settings' && (
          <div
            style={{
              background: '#ffffff',
              borderRadius: '16px',
              border: '1px solid #eae7f0',
              padding: '24px',
            }}
          >
            <h3 style={{ margin: '0 0 12px 0', fontSize: '16px', fontWeight: 700, color: '#282332' }}>
              Institute Information
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxWidth: '480px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#615b70', marginBottom: '4px' }}>
                  Institute Name
                </label>
                <input
                  type="text"
                  defaultValue="La Petite Fleur Academy"
                  style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid #eae7f0', fontSize: '13px' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#615b70', marginBottom: '4px' }}>
                  Campus Location
                </label>
                <input
                  type="text"
                  defaultValue="Dehiwala, Sri Lanka"
                  style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid #eae7f0', fontSize: '13px' }}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </PortalShell>
  );
}
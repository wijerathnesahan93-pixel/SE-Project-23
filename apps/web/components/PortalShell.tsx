'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import {
  Menu,
  X,
  Bell,
  Search,
  LogOut,
  ChevronDown,
  LucideIcon,
  Shield,
  Sparkles,
} from 'lucide-react';

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  badge?: string | number;
}

interface PortalShellProps {
  roleTitle: string;
  roleBadge: string;
  roleThemeColor?: string;
  navItems: NavItem[];
  userProfile?: {
    name: string;
    subtext: string;
    initials: string;
  };
  children: React.ReactNode;
}

export default function PortalShell({
  roleTitle,
  roleBadge,
  roleThemeColor = '#7655C9',
  navItems,
  userProfile = { name: 'LPF User', subtext: 'Academy Member', initials: 'LU' },
  children,
}: PortalShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileMenuOpen(false);
    setShowNotifications(false);
    setShowProfileMenu(false);
  }, [pathname]);

  const handleLogout = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('lpf_auth_token');
      localStorage.removeItem('lpf_auth_user');
    }
    router.push('/login');
  };

  return (
    <>
      {/* Responsive styles for Portal layout */}
      <style dangerouslySetInnerHTML={{ __html: `
        .lpf-shell-root {
          display: flex;
          min-height: 100vh;
          background: #f7f6fa;
          font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          overflow-x: hidden;
        }

        /* Desktop Sidebar (>= 1024px) */
        @media (min-width: 1024px) {
          .lpf-desktop-sidebar {
            width: 250px;
            background: #ffffff;
            border-right: 1px solid #eae7f0;
            padding: 24px 16px;
            display: flex;
            flex-direction: column;
            gap: 8px;
            position: sticky;
            top: 0;
            height: 100vh;
            flex-shrink: 0;
            box-sizing: border-box;
          }
          .lpf-mobile-header-btn {
            display: none !important;
          }
          .lpf-mobile-overlay, .lpf-mobile-drawer {
            display: none !important;
          }
          .lpf-main-content-col {
            flex: 1;
            min-width: 0;
            display: flex;
            flex-direction: column;
          }
        }

        /* Mobile & Tablet (< 1024px) */
        @media (max-width: 1023px) {
          .lpf-desktop-sidebar {
            display: none !important;
          }
          .lpf-mobile-header-btn {
            display: inline-flex !important;
          }
          .lpf-mobile-overlay {
            position: fixed;
            inset: 0;
            background: rgba(30, 24, 43, 0.45);
            backdrop-filter: blur(3px);
            z-index: 100;
          }
          .lpf-mobile-drawer {
            position: fixed;
            top: 0;
            left: 0;
            bottom: 0;
            width: min(290px, 82vw);
            background: #ffffff;
            z-index: 110;
            box-shadow: 16px 0 36px rgba(0, 0, 0, 0.14);
            padding: 20px 16px;
            display: flex;
            flex-direction: column;
            gap: 12px;
            box-sizing: border-box;
            transform: translateX(0);
            animation: slideInLeft 0.22s ease-out;
          }
          .lpf-main-content-col {
            width: 100%;
            min-width: 0;
            display: flex;
            flex-direction: column;
          }
        }

        @keyframes slideInLeft {
          from { transform: translateX(-100%); }
          to { transform: translateX(0); }
        }

        /* Responsive Popovers */
        .lpf-popover-dropdown {
          position: absolute;
          top: 48px;
          right: 0;
          width: min(320px, calc(100vw - 28px));
          background: #ffffff;
          border-radius: 14px;
          border: 1px solid #eae7f0;
          box-shadow: 0 16px 42px rgba(40, 29, 71, 0.13);
          padding: 16px;
          z-index: 90;
        }
      `}} />

      <div className="lpf-shell-root">
        {/* ========================================================= */}
        {/* Desktop Permanent Sidebar (>= 1024px)                     */}
        {/* ========================================================= */}
        <aside className="lpf-desktop-sidebar">
          {/* Logo Brand Header */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '0 8px 20px', borderBottom: '1px solid #f0edf5' }}>
            <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: roleThemeColor, color: '#ffffff', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: '15px' }}>
              LPF
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: '15px', color: '#282332', letterSpacing: '-0.3px' }}>
                {roleTitle}
              </div>
              <div style={{ fontSize: '11px', color: '#777386', fontWeight: 500 }}>
                {roleBadge}
              </div>
            </div>
          </div>

          {/* Navigation Links */}
          <nav style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '16px', flex: 1, overflowY: 'auto' }}>
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href + item.label}
                  href={item.href}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    padding: '10px 12px',
                    borderRadius: '9px',
                    textDecoration: 'none',
                    fontSize: '13px',
                    fontWeight: isActive ? 650 : 500,
                    background: isActive ? '#f0ebfa' : 'transparent',
                    color: isActive ? roleThemeColor : '#615b70',
                    transition: 'background 0.15s ease, color 0.15s ease',
                  }}
                >
                  <Icon size={18} style={{ color: isActive ? roleThemeColor : '#827c91', flexShrink: 0 }} />
                  <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {item.label}
                  </span>
                  {item.badge !== undefined && (
                    <span style={{ fontSize: '10px', fontWeight: 700, padding: '2px 6px', borderRadius: '6px', background: '#e6dcfa', color: roleThemeColor }}>
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Bottom Footer Actions */}
          <div style={{ borderTop: '1px solid #f0edf5', paddingTop: '12px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <button
              onClick={handleLogout}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '9px 12px',
                borderRadius: '8px',
                border: 'none',
                background: 'transparent',
                color: '#d95364',
                fontSize: '12.5px',
                fontWeight: 600,
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <LogOut size={16} />
              <span>Log out</span>
            </button>
          </div>
        </aside>

        {/* ========================================================= */}
        {/* Mobile Slide-Out Drawer (< 1024px)                        */}
        {/* ========================================================= */}
        {mobileMenuOpen && (
          <>
            <div className="lpf-mobile-overlay" onClick={() => setMobileMenuOpen(false)} />
            <aside className="lpf-mobile-drawer">
              {/* Drawer Header */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '16px', borderBottom: '1px solid #f0edf5' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{ width: '34px', height: '34px', borderRadius: '8px', background: roleThemeColor, color: '#ffffff', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: '14px' }}>
                    LPF
                  </div>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '14px', color: '#282332' }}>{roleTitle}</div>
                    <div style={{ fontSize: '10.5px', color: '#777386' }}>{roleBadge}</div>
                  </div>
                </div>
                <button
                  onClick={() => setMobileMenuOpen(false)}
                  style={{ width: '32px', height: '32px', borderRadius: '8px', border: '1px solid #eee', background: '#faf9fc', display: 'grid', placeItems: 'center', cursor: 'pointer', color: '#615b70' }}
                >
                  <X size={18} />
                </button>
              </div>

              {/* Drawer Nav Items */}
              <nav style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: 1, overflowY: 'auto' }}>
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = pathname === item.href;
                  return (
                    <Link
                      key={item.href + item.label}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px',
                        padding: '11px 12px',
                        borderRadius: '9px',
                        textDecoration: 'none',
                        fontSize: '13.5px',
                        fontWeight: isActive ? 650 : 500,
                        background: isActive ? '#f0ebfa' : 'transparent',
                        color: isActive ? roleThemeColor : '#615b70',
                      }}
                    >
                      <Icon size={18} style={{ color: isActive ? roleThemeColor : '#827c91' }} />
                      <span style={{ flex: 1 }}>{item.label}</span>
                      {item.badge !== undefined && (
                        <span style={{ fontSize: '10px', fontWeight: 700, padding: '2px 6px', borderRadius: '6px', background: '#e6dcfa', color: roleThemeColor }}>
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </nav>

              {/* Drawer Logout */}
              <div style={{ borderTop: '1px solid #f0edf5', paddingTop: '12px' }}>
                <button
                  onClick={handleLogout}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: 'none',
                    background: '#fdf2f3',
                    color: '#d95364',
                    fontSize: '13px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    width: '100%',
                    textAlign: 'left',
                  }}
                >
                  <LogOut size={16} />
                  <span>Log out</span>
                </button>
              </div>
            </aside>
          </>
        )}

        {/* ========================================================= */}
        {/* Main Content Column (Universal Header & Scrollable Body)  */}
        {/* ========================================================= */}
        <div className="lpf-main-content-col">
          {/* Top Sticky Header */}
          <header
            style={{
              height: '68px',
              background: 'rgba(255, 255, 255, 0.96)',
              backdropFilter: 'blur(12px)',
              borderBottom: '1px solid #eae7f0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0 clamp(14px, 3vw, 32px)',
              position: 'sticky',
              top: 0,
              zIndex: 30,
              gap: '12px',
            }}
          >
            {/* Left Header: Mobile Hamburger + Breadcrumb/Search */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
              <button
                className="lpf-mobile-header-btn"
                onClick={() => setMobileMenuOpen(true)}
                style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '10px',
                  border: '1px solid #eae7f0',
                  background: '#ffffff',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  color: '#282332',
                }}
              >
                <Menu size={20} />
              </button>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  background: '#f7f6fa',
                  padding: '7px 12px',
                  borderRadius: '10px',
                  border: '1px solid #eae7f0',
                  maxWidth: '280px',
                }}
              >
                <Search size={15} color="#9691a5" style={{ flexShrink: 0 }} />
                <input
                  type="text"
                  placeholder="Search..."
                  style={{
                    border: 'none',
                    background: 'transparent',
                    outline: 'none',
                    fontSize: '12.5px',
                    color: '#282332',
                    width: '100%',
                    minWidth: '60px',
                  }}
                />
              </div>
            </div>

            {/* Right Header: Notification Popover & User Profile */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 'clamp(8px, 2vw, 16px)', flexShrink: 0 }}>
              {/* Notification Popover Anchor */}
              <div style={{ position: 'relative' }}>
                <button
                  onClick={() => setShowNotifications(!showNotifications)}
                  style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '10px',
                    border: '1px solid #eae7f0',
                    background: '#ffffff',
                    display: 'grid',
                    placeItems: 'center',
                    cursor: 'pointer',
                    position: 'relative',
                  }}
                >
                  <Bell size={18} color="#615b70" />
                  <span style={{ position: 'absolute', top: '7px', right: '7px', width: '7px', height: '7px', borderRadius: '50%', background: '#d95364', border: '1.5px solid #fff' }} />
                </button>

                {showNotifications && (
                  <div className="lpf-popover-dropdown">
                    <div style={{ fontWeight: 700, fontSize: '13.5px', marginBottom: '10px', color: '#282332', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span>Notifications</span>
                      <span style={{ fontSize: '11px', color: roleThemeColor, fontWeight: 600 }}>Mark all read</span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div style={{ padding: '8px 10px', borderRadius: '8px', background: '#f7f6fa', fontSize: '12px' }}>
                        <div style={{ fontWeight: 600, color: '#282332' }}>System Ready</div>
                        <div style={{ color: '#777386', fontSize: '11px' }}>Welcome to LPF IntelliLearn 2026.</div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* User Avatar */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '50%',
                    background: roleThemeColor,
                    color: '#ffffff',
                    display: 'grid',
                    placeItems: 'center',
                    fontWeight: 700,
                    fontSize: '12.5px',
                    flexShrink: 0,
                  }}
                >
                  {userProfile.initials}
                </div>
                <div style={{ display: 'none', flexDirection: 'column', lineHeight: 1.2 }} className="desktop-user-text">
                  <div style={{ fontWeight: 700, fontSize: '12.5px', color: '#282332' }}>{userProfile.name}</div>
                  <div style={{ fontSize: '10.5px', color: '#777386' }}>{userProfile.subtext}</div>
                </div>
              </div>
            </div>
          </header>

          {/* Main Scrollable Body */}
          <main style={{ padding: 'clamp(16px, 3.5vw, 32px)', width: '100%', maxWidth: '1440px', boxSizing: 'border-box', margin: '0 auto' }}>
            {children}
          </main>
        </div>
      </div>
    </>
  );
}
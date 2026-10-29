'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AdminHeader } from '@/components/admin/AdminHeader';
import { AdminSidebar } from '@/components/admin/AdminSidebar';
import { AdminUserProfile } from '@/components/admin/types';
import {
  InstituteProfile,
  AcademicYearOption,
  InstituteBrandCard,
  InstituteContactCard,
  InstituteSignatoryCard,
} from '@/components/admin/institute';
import { fetchAPI } from '@/lib/api';
import { getStoredToken, getStoredUser, clearAuthSession } from '@/lib/auth';
import { Save, CheckCircle2, AlertCircle, Building, Loader2 } from 'lucide-react';
import { useInstitute } from '@/context/InstituteContext';

export default function InstituteProfilePage() {
  const router = useRouter();
  const { updateInstituteBranding } = useInstitute();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Admin user state for header
  const [adminUser, setAdminUser] = useState<AdminUserProfile>({
    initials: 'AD',
    fullName: 'A. Dharmasiri',
    roleTitle: 'System Administrator',
    portalRole: 'Admin',
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Form states
  const [profile, setProfile] = useState<InstituteProfile>({
    id: 'inst_lpf_01',
    name: 'LPF Academy of Higher Education',
    logoUrl: 'https://lpf.lk/logo.png',
    primaryColor: '#7655C9',
    address: 'No. 45, Station Road, Colombo 03, Western Province, Sri Lanka',
    telephone: '+94 11 258 9632',
    hotline: '+94 77 123 4567',
    email: 'admin@lpf.edu.lk',
    website: 'https://lpf.lk',
    registrationNumber: 'W/GA/2021/489',
    signatoryName: 'Dr. K. Liyanage',
    signatoryTitle: 'Director of Academic Affairs & Examinations',
    motto: 'Inspiring Academic Excellence, Fostering Global Competence',
    activeAcademicYearId: 'ay_2026',
    activeYearName: 'Academic Year 2026',
  });

  const [academicYears, setAcademicYears] = useState<AcademicYearOption[]>([]);

  const showFeedback = (text: string, type: 'success' | 'error' = 'success') => {
    setFeedbackMessage({ text, type });
    setTimeout(() => setFeedbackMessage(null), 4000);
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await fetchAPI<{
        institute: InstituteProfile;
        academicYears: AcademicYearOption[];
      }>('/admin/institute-profile');

      if (res.success && res.data) {
        if (res.data.institute) {
          const inst = res.data.institute;
          setProfile({
            ...inst,
            name: inst.name || '',
            registrationNumber: inst.registrationNumber || '',
            motto: inst.motto || '',
            address: inst.address || '',
            telephone: inst.telephone || '',
            hotline: inst.hotline || '',
            email: inst.email || '',
            website: inst.website || '',
            signatoryName: inst.signatoryName || '',
            signatoryTitle: inst.signatoryTitle || '',
            activeAcademicYearId: inst.activeAcademicYearId || '',
          });
        }
        if (Array.isArray(res.data.academicYears)) {
          setAcademicYears(res.data.academicYears);
        }
      }
    } catch (err: any) {
      console.error('Failed to load institute profile:', err);
      showFeedback('Failed to load institute profile from server.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const token = getStoredToken();
      const parsed = getStoredUser();
      const isPreview = window.location.search.includes('preview=true');

      if (!isPreview && (!token || parsed?.role !== 'ADMIN')) {
        clearAuthSession();
        router.replace('/login');
        return;
      }

      if (parsed) {
        const firstName = parsed.firstName || 'System';
        const lastName = parsed.lastName || 'Administrator';
        const initials = `${firstName[0] || 'A'}${lastName[0] || 'D'}`.toUpperCase();
        const fullName = `${firstName} ${lastName}`.trim();

        setAdminUser({
          initials,
          fullName,
          roleTitle: 'System Administrator',
          portalRole: 'Admin',
        });
      }
    }

    loadData();
  }, []);

  const handleLogout = async () => {
    try {
      await fetchAPI('/auth/logout', { method: 'POST' });
    } catch {
      // Ignore network errors on signout
    }
    clearAuthSession();
    router.replace('/login');
  };

  const handleFieldChange = (field: keyof InstituteProfile, value: string) => {
    setProfile((prev) => {
      const updated = { ...prev, [field]: value };
      if (field === 'activeAcademicYearId') {
        const found = academicYears.find((y) => y.id === value);
        if (found) {
          updated.activeYearName = found.yearName;
        }
      }
      return updated;
    });

    if (field === 'primaryColor') {
      updateInstituteBranding({ primaryColor: value });
    } else if (field === 'name') {
      updateInstituteBranding({ name: value });
    } else if (field === 'logoUrl') {
      updateInstituteBranding({ logoUrl: value });
    }
  };

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!profile.name.trim()) {
      showFeedback('Institute Name is required.', 'error');
      return;
    }

    try {
      setSaving(true);
      const res = await fetchAPI<any>('/admin/institute-profile', {
        method: 'PUT',
        body: JSON.stringify(profile),
      });

      if (res.success) {
        updateInstituteBranding({
          name: profile.name,
          logoUrl: profile.logoUrl,
          primaryColor: profile.primaryColor,
          motto: profile.motto,
        });
        showFeedback('Institute Profile & Letterhead details updated successfully across all portals!');
      } else {
        showFeedback(res.error?.message || 'Failed to update institute profile.', 'error');
      }
    } catch (err: any) {
      showFeedback(err.message || 'Error updating institute profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F6FA] w-full max-w-full overflow-x-hidden">
      {/* 1. Global Navigation Sidebar */}
      <AdminSidebar
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        activeRoute="/admin/institute-profile"
        onLogout={handleLogout}
      />

      <div className="lg:pl-[240px] flex flex-col min-h-screen w-full max-w-full min-w-0 overflow-x-hidden">
        {/* 2. Global Header */}
        <AdminHeader
          user={adminUser}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        {/* Transient Feedback Banner */}
        {feedbackMessage && (
          <div className="fixed top-20 right-6 z-50 animate-in fade-in slide-in-from-top-4 duration-200">
            <div
              className={`flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-lg border text-xs font-semibold ${
                feedbackMessage.type === 'success'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-rose-50 text-rose-800 border-rose-200'
              }`}
            >
              {feedbackMessage.type === 'success' ? (
                <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle size={16} className="text-rose-600 shrink-0" />
              )}
              <span>{feedbackMessage.text}</span>
            </div>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-7 max-w-4xl w-full mx-auto flex flex-col gap-6 min-w-0">
          {/* Page Title & Save Action */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#24212D] tracking-tight">
                Institute Profile & Brand Identity
              </h1>
            </div>

            <button
              type="button"
              onClick={handleSave}
              disabled={saving || loading}
              className="flex items-center justify-center gap-2 px-5 py-2.5 text-white rounded-xl text-xs sm:text-sm font-bold transition-all shadow-sm active:scale-95 shrink-0 cursor-pointer disabled:opacity-60" style={{ backgroundColor: "var(--brand-primary, #7655C9)" }}
            >
              {saving ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <Save size={16} />
              )}
              <span>{saving ? 'Saving Changes...' : 'Save Changes'}</span>
            </button>
          </div>

          {/* Configuration Form */}
          <form onSubmit={handleSave} className="flex flex-col gap-6">
            {/* Card 1: Brand & Logo */}
            <InstituteBrandCard
              data={profile}
              onChange={handleFieldChange}
            />

            {/* Card 2: Campus Location & Contacts */}
            <InstituteContactCard
              data={profile}
              onChange={handleFieldChange}
            />

            {/* Card 3: Signatory & Academic Year */}
            <InstituteSignatoryCard
              data={profile}
              academicYears={academicYears}
              onChange={handleFieldChange}
            />

            {/* Bottom Quick Save */}
            <div className="flex items-center justify-end pb-8">
              <button
                type="submit"
                disabled={saving || loading}
                className="flex items-center justify-center gap-2 px-6 py-2.5 text-white rounded-xl text-xs sm:text-sm font-bold transition-all shadow-sm active:scale-95 cursor-pointer disabled:opacity-60" style={{ backgroundColor: "var(--brand-primary, #7655C9)" }}
              >
                {saving ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <Save size={16} />
                )}
                <span>{saving ? 'Saving...' : 'Save All Changes'}</span>
              </button>
            </div>
          </form>
        </main>
      </div>
    </div>
  );
}

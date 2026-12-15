'use client';

import React, { useState, useEffect } from 'react';
import { X, UserCheck, Trash2 } from 'lucide-react';
import { UserRoleType, UserAccount } from './types';

interface SubjectOption {
  id: string;
  name: string;
  code: string;
  keyStage?: string;
  examBoard?: string;
}

interface EditUserModalProps {
  isOpen: boolean;
  user: UserAccount | null;
  subjectsList?: SubjectOption[];
  onClose: () => void;
  onSave: (updatedUser: UserAccount) => void | boolean | Promise<void | boolean>;
  onDelete?: (userId: string) => void;
}

export const EditUserModal: React.FC<EditUserModalProps> = ({
  isOpen,
  user,
  subjectsList = [],
  onClose,
  onSave,
  onDelete,
}) => {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRoleType>('STUDENT');
  const [allocation, setAllocation] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) {
      setFirstName(user.firstName);
      setLastName(user.lastName);
      setEmail(user.email);
      setRole(user.role);
      setAllocation(user.allocationPrimary);
      setSelectedSubjectId(user.specializationSubjectId || '');
      setError('');
    }
  }, [user]);

  if (!isOpen || !user) return null;

  const isSuperAdmin = user.role === 'ADMIN' && (user.id === 'usr_admin_01' || user.userCode.includes('ADM-0001'));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim() || !email.trim()) {
      setError('First name, last name, and email are required.');
      return;
    }

    let allocPrimary = allocation.trim() || user.allocationPrimary;
    if (role === 'TEACHER' && selectedSubjectId) {
      const foundSub = subjectsList.find((s) => s.id === selectedSubjectId);
      if (foundSub) {
        allocPrimary = `${foundSub.name} (${foundSub.code})`;
      }
    }

    const ok = await Promise.resolve(onSave({
      ...user,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: email.trim().toLowerCase(),
      role,
      specializationSubjectId: role === 'TEACHER' ? selectedSubjectId || null : null,
      allocationPrimary: allocPrimary,
    }));
    if (ok === false) return;
    onClose();
  };

  const pri = subjectsList.filter((s) => s.keyStage === 'KS1_KS2');
  const ls = subjectsList.filter((s) => s.keyStage === 'KS3');
  const igcse = subjectsList.filter((s) => s.keyStage === 'KS4');
  const al = subjectsList.filter((s) => s.keyStage === 'KS5');
  const oth = subjectsList.filter((s) => !['KS1_KS2', 'KS3', 'KS4', 'KS5'].includes(s.keyStage || ''));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#24212D]/40 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Modal Dialog */}
      <div className="relative w-full max-w-lg bg-white rounded-2xl border border-[#EAE7F0] shadow-2xl p-6 z-50 flex flex-col gap-5 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#F0EDF5]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] flex items-center justify-center font-bold">
              <UserCheck size={18} />
            </div>
            <div>
              <h3 className="font-extrabold text-base text-[#24212D]">
                Edit User Details
              </h3>
              <p className="text-xs text-[#777386] font-mono">
                ID: {user.userCode}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#777386] hover:bg-[#F7F6FA] hover:text-[#24212D] transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#24212D] mb-1">
                First Name *
              </label>
              <input
                type="text"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="w-full px-3.5 py-2 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs text-[#24212D] outline-none focus:border-[var(--brand-primary,#7655C9)] focus:bg-white transition-all"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#24212D] mb-1">
                Last Name *
              </label>
              <input
                type="text"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="w-full px-3.5 py-2 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs text-[#24212D] outline-none focus:border-[var(--brand-primary,#7655C9)] focus:bg-white transition-all"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#24212D] mb-1">
              Email Address *
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs text-[#24212D] outline-none focus:border-[var(--brand-primary,#7655C9)] focus:bg-white transition-all"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#24212D] mb-1">
                User Role *
              </label>
              <select
                disabled={isSuperAdmin}
                value={role}
                onChange={(e) => setRole(e.target.value as UserRoleType)}
                className="w-full px-3 py-2 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs font-semibold text-[#24212D] outline-none focus:border-[var(--brand-primary,#7655C9)] focus:bg-white transition-all disabled:opacity-60"
              >
                <option value="STUDENT">Student</option>
                <option value="TEACHER">Teacher</option>
                <option value="PARENT">Parent</option>
                <option value="ADMIN">Administrator</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#24212D] mb-1">
                {role === 'STUDENT'
                  ? 'Assigned Class / Cohort'
                  : role === 'TEACHER'
                  ? 'Subject Specialization'
                  : role === 'PARENT'
                  ? 'Linked Student Code'
                  : 'Role Scope'}
              </label>

              {role === 'TEACHER' && subjectsList.length > 0 ? (
                <select
                  value={selectedSubjectId}
                  onChange={(e) => setSelectedSubjectId(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs font-semibold text-[#24212D] outline-none focus:border-[var(--brand-primary,#7655C9)] focus:bg-white transition-all"
                >
                  <option value="">-- General Faculty (No Specialization) --</option>
                  {pri.length > 0 && (
                    <optgroup label="1. Cambridge Primary (Years 1–6 • KS1/KS2)">
                      {pri.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.code})
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {ls.length > 0 && (
                    <optgroup label="2. Cambridge Lower Secondary (Years 7–9 • KS3)">
                      {ls.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.code})
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {igcse.length > 0 && (
                    <optgroup label="3. Cambridge Upper Secondary / IGCSE (Years 10–11 • KS4)">
                      {igcse.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.code})
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {al.length > 0 && (
                    <optgroup label="4. Cambridge Advanced / AS & A Level (Years 12–13 • KS5)">
                      {al.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.code})
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {oth.length > 0 && (
                    <optgroup label="Other Curriculum Subjects">
                      {oth.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.code})
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              ) : (
                <input
                  type="text"
                  value={allocation}
                  onChange={(e) => setAllocation(e.target.value)}
                  placeholder={
                    role === 'STUDENT'
                      ? 'e.g. Year 10-A (IGCSE)'
                      : role === 'TEACHER'
                      ? 'e.g. Cambridge Mathematics (0580)'
                      : role === 'PARENT'
                      ? 'e.g. LPF-ST-0284'
                      : 'e.g. Full System Governance'
                  }
                  className="w-full px-3.5 py-2 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs text-[#24212D] outline-none focus:border-[var(--brand-primary,#7655C9)] focus:bg-white transition-all"
                />
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-between pt-3 border-t border-[#F0EDF5]">
            {!isSuperAdmin && onDelete ? (
              <button
                type="button"
                onClick={() => {
                  if (confirm(`Are you sure you want to permanently delete account for ${user.firstName} ${user.lastName}?`)) {
                    onDelete(user.id);
                    onClose();
                  }
                }}
                className="px-3.5 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold hover:bg-rose-100 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Trash2 size={14} />
                <span>Delete Account</span>
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-[#EAE7F0] text-xs font-bold text-[#777386] hover:bg-[#F7F6FA] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-[var(--brand-primary,#7655C9)] text-white rounded-xl text-xs font-bold hover:bg-[var(--brand-strong,#6543B5)] transition-colors shadow-sm cursor-pointer"
              >
                Save Changes
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditUserModal;

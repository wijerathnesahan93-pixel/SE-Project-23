'use client';

import React, { useState, useEffect } from 'react';
import { X, UserPlus, GraduationCap, BookOpen, UserCheck, Shield, Sparkles } from 'lucide-react';
import { UserRoleType, UserAccount } from './types';

export interface DropdownClassOption {
  id: string;
  name: string;
  classCode: string;
  stream?: string;
  levelName?: string;
}

export interface DropdownSubjectOption {
  id: string;
  name: string;
  code: string;
  keyStage?: string;
  examBoard?: string;
}

export interface DropdownStudentOption {
  id: string;
  firstName: string;
  lastName: string;
  userCode?: string;
}

interface CreateUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (user: Partial<UserAccount> & { 
    password?: string;
    classId?: string;
    subjectId?: string;
    linkedStudentId?: string;
  }) => void | boolean | Promise<void | boolean>;
  classesList?: DropdownClassOption[];
  subjectsList?: DropdownSubjectOption[];
  studentsList?: DropdownStudentOption[];
}

export const CreateUserModal: React.FC<CreateUserModalProps> = ({
  isOpen,
  onClose,
  onCreate,
  classesList = [],
  subjectsList = [],
  studentsList = [],
}) => {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRoleType>('STUDENT');
  
  // Dynamic Dropdown states
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [customAllocation, setCustomAllocation] = useState('');

  const [rfidUid, setRfidUid] = useState('');
  const [password, setPassword] = useState('Password@123');
  const [error, setError] = useState('');

  // Auto-select first item when role changes if options exist
  useEffect(() => {
    if (role === 'STUDENT' && classesList.length > 0 && !selectedClassId) {
      setSelectedClassId(classesList[0].id);
    } else if (role === 'TEACHER' && subjectsList.length > 0 && !selectedSubjectId) {
      setSelectedSubjectId(subjectsList[0].id);
    } else if (role === 'PARENT' && studentsList.length > 0 && !selectedStudentId) {
      setSelectedStudentId(studentsList[0].id);
    }
  }, [role, classesList, subjectsList, studentsList, selectedClassId, selectedSubjectId, selectedStudentId]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim() || !email.trim()) {
      setError('Please fill in First Name, Last Name, and Email.');
      return;
    }

    let allocPrimary = '';
    let classId: string | undefined = undefined;
    let subjectId: string | undefined = undefined;
    let linkedStudentId: string | undefined = undefined;

    if (role === 'STUDENT') {
      const cls = classesList.find((c) => c.id === selectedClassId);
      classId = selectedClassId || undefined;
      allocPrimary = cls ? `${cls.name} (${cls.stream || 'General'})` : customAllocation.trim() || 'General Primary/Secondary';
    } else if (role === 'TEACHER') {
      const sbj = subjectsList.find((s) => s.id === selectedSubjectId);
      subjectId = selectedSubjectId || undefined;
      allocPrimary = sbj ? `${sbj.name} (${sbj.code})` : customAllocation.trim() || 'General Faculty';
    } else if (role === 'PARENT') {
      const stu = studentsList.find((s) => s.id === selectedStudentId);
      linkedStudentId = selectedStudentId || undefined;
      allocPrimary = stu ? `Parent of ${stu.firstName} ${stu.lastName}` : customAllocation.trim() || 'Guardian Profile';
    } else {
      allocPrimary = 'System Administration';
    }

    const ok = await Promise.resolve(onCreate({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: email.trim().toLowerCase(),
      role,
      allocationPrimary: allocPrimary,
      allocationSecondary: (role === 'STUDENT' && rfidUid.trim()) ? `Digital QR: ${rfidUid.trim()}` : undefined,
      status: 'ACTIVE',
      password,
      classId,
      subjectId,
      linkedStudentId,
    }));

    if (ok === false) return;

    // Reset and close only after success
    setFirstName('');
    setLastName('');
    setEmail('');
    setSelectedClassId('');
    setSelectedSubjectId('');
    setSelectedStudentId('');
    setCustomAllocation('');
    setRfidUid('');
    setError('');
    onClose();
  };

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
            <div className="w-9 h-9 rounded-xl bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] flex items-center justify-center">
              <UserPlus size={18} />
            </div>
            <div>
              <h3 className="font-extrabold text-base text-[#24212D]">
                Register New User Account
              </h3>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#777386] hover:bg-[#F7F6FA] hover:text-[#24212D] transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Error message */}
        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-medium">
            {error}
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {/* First & Last Name */}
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
                placeholder="e.g. Kavindi"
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
                placeholder="e.g. Perera"
                className="w-full px-3.5 py-2 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs text-[#24212D] outline-none focus:border-[var(--brand-primary,#7655C9)] focus:bg-white transition-all"
              />
            </div>
          </div>

          {/* Email Address */}
          <div>
            <label className="block text-xs font-semibold text-[#24212D] mb-1">
              Email Address *
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. user@lpf.edu"
              className="w-full px-3.5 py-2 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs text-[#24212D] outline-none focus:border-[var(--brand-primary,#7655C9)] focus:bg-white transition-all"
            />
          </div>

          {/* Role & Dynamic Allocation Dropdown */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#24212D] mb-1">
                User Role *
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRoleType)}
                className="w-full px-3 py-2 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs font-semibold text-[#24212D] outline-none focus:border-[var(--brand-primary,#7655C9)] focus:bg-white transition-all"
              >
                <option value="STUDENT">Student</option>
                <option value="TEACHER">Teacher</option>
                <option value="PARENT">Parent</option>
                <option value="ADMIN">Administrator</option>
              </select>
            </div>

            <div>
              {/* STUDENT: Class Selection Dropdown */}
              {role === 'STUDENT' && (
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-[#24212D] mb-1">
                    <GraduationCap size={13} className="text-[var(--brand-primary,#7655C9)]" />
                    Assign Class / Cohort *
                  </label>
                  {classesList.length > 0 ? (
                    <select
                      value={selectedClassId}
                      onChange={(e) => setSelectedClassId(e.target.value)}
                      className="w-full px-3 py-2 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs font-semibold text-[#24212D] outline-none focus:border-[var(--brand-primary,#7655C9)] focus:bg-white transition-all"
                    >
                      <option value="">Select Created Class...</option>
                      {classesList.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} {c.classCode ? `(${c.classCode})` : ''} - {c.stream || 'General'}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={customAllocation}
                      onChange={(e) => setCustomAllocation(e.target.value)}
                      placeholder="e.g. Year 10-A (Cambridge IGCSE)"
                      className="w-full px-3.5 py-2 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs text-[#24212D] outline-none focus:border-[var(--brand-primary,#7655C9)] focus:bg-white transition-all"
                    />
                  )}
                </div>
              )}

              {/* TEACHER: Subject Specialization Dropdown */}
              {role === 'TEACHER' && (
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-[#24212D] mb-1">
                    <BookOpen size={13} className="text-[var(--brand-primary,#7655C9)]" />
                    Teaching Subject *
                  </label>
                  {subjectsList.length > 0 ? (
                    <select
                      value={selectedSubjectId}
                      onChange={(e) => setSelectedSubjectId(e.target.value)}
                      className="w-full px-3 py-2 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs font-semibold text-[#24212D] outline-none focus:border-[var(--brand-primary,#7655C9)] focus:bg-white transition-all"
                    >
                      <option value="">-- Select Faculty Teaching Subject --</option>
                      {subjectsList.filter((s) => s.keyStage === 'KS1_KS2').length > 0 && (
                        <optgroup label="1. Cambridge Primary (Years 1–6 • KS1/KS2)">
                          {subjectsList.filter((s) => s.keyStage === 'KS1_KS2').map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name} ({s.code})
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {subjectsList.filter((s) => s.keyStage === 'KS3').length > 0 && (
                        <optgroup label="2. Cambridge Lower Secondary (Years 7–9 • KS3)">
                          {subjectsList.filter((s) => s.keyStage === 'KS3').map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name} ({s.code})
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {subjectsList.filter((s) => s.keyStage === 'KS4').length > 0 && (
                        <optgroup label="3. Cambridge Upper Secondary / IGCSE (Years 10–11 • KS4)">
                          {subjectsList.filter((s) => s.keyStage === 'KS4').map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name} ({s.code})
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {subjectsList.filter((s) => s.keyStage === 'KS5').length > 0 && (
                        <optgroup label="4. Cambridge Advanced / AS & A Level (Years 12–13 • KS5)">
                          {subjectsList.filter((s) => s.keyStage === 'KS5').map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name} ({s.code})
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {subjectsList.filter((s) => !['KS1_KS2', 'KS3', 'KS4', 'KS5'].includes(s.keyStage || '')).length > 0 && (
                        <optgroup label="Other Curriculum Subjects">
                          {subjectsList.filter((s) => !['KS1_KS2', 'KS3', 'KS4', 'KS5'].includes(s.keyStage || '')).map((s) => (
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
                      value={customAllocation}
                      onChange={(e) => setCustomAllocation(e.target.value)}
                      placeholder="e.g. Cambridge IGCSE Mathematics"
                      className="w-full px-3.5 py-2 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs text-[#24212D] outline-none focus:border-[var(--brand-primary,#7655C9)] focus:bg-white transition-all"
                    />
                  )}
                </div>
              )}

              {/* PARENT: Student Selection Dropdown */}
              {role === 'PARENT' && (
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-[#24212D] mb-1">
                    <UserCheck size={13} className="text-[var(--brand-primary,#7655C9)]" />
                    Link to Student *
                  </label>
                  {studentsList.length > 0 ? (
                    <select
                      value={selectedStudentId}
                      onChange={(e) => setSelectedStudentId(e.target.value)}
                      className="w-full px-3 py-2 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs font-semibold text-[#24212D] outline-none focus:border-[var(--brand-primary,#7655C9)] focus:bg-white transition-all"
                    >
                      <option value="">Select Registered Child...</option>
                      {studentsList.map((stu) => (
                        <option key={stu.id} value={stu.id}>
                          {stu.firstName} {stu.lastName} {stu.userCode ? `(${stu.userCode})` : ''}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={customAllocation}
                      onChange={(e) => setCustomAllocation(e.target.value)}
                      placeholder="e.g. LPF-ST-1001"
                      className="w-full px-3.5 py-2 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs text-[#24212D] outline-none focus:border-[var(--brand-primary,#7655C9)] focus:bg-white transition-all"
                    />
                  )}
                </div>
              )}

              {/* ADMIN: Role Scope */}
              {role === 'ADMIN' && (
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-[#24212D] mb-1">
                    <Shield size={13} className="text-[var(--brand-primary,#7655C9)]" />
                    Role Scope
                  </label>
                  <input
                    type="text"
                    disabled
                    value="System Administration"
                    className="w-full px-3.5 py-2 bg-[var(--brand-soft,#F0EBFA)]/50 border border-[#EAE7F0] rounded-xl text-xs font-medium text-[var(--brand-primary,#7655C9)] outline-none"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Password & Student-Only Digital QR Token */}
          {role === 'STUDENT' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-[#24212D]">
                    Digital QR Token / Code
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const num = Math.floor(1000 + Math.random() * 9000);
                      const hex = Math.random().toString(36).substring(2, 5).toUpperCase();
                      setRfidUid(`QR-2026-ST-${num}-${hex}`);
                    }}
                    className="text-[10px] font-bold text-[var(--brand-primary,#7655C9)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles size={11} /> Auto-Generate
                  </button>
                </div>
                <input
                  type="text"
                  value={rfidUid}
                  onChange={(e) => setRfidUid(e.target.value)}
                  placeholder="Auto-assigned if left blank"
                  className="w-full px-3.5 py-2 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs text-[#24212D] outline-none focus:border-[var(--brand-primary,#7655C9)] focus:bg-white transition-all font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#24212D] mb-1">
                  Initial Password *
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs text-[#24212D] outline-none focus:border-[var(--brand-primary,#7655C9)] focus:bg-white transition-all"
                />
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-[#24212D] mb-1">
                Initial Password *
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs text-[#24212D] outline-none focus:border-[var(--brand-primary,#7655C9)] focus:bg-white transition-all"
              />
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#F0EDF5]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[#EAE7F0] text-xs font-bold text-[#777386] hover:bg-[#F7F6FA] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-[var(--brand-primary,#7655C9)] text-white rounded-xl text-xs font-bold hover:bg-[var(--brand-strong,#6543B5)] transition-colors shadow-sm"
            >
              Create Account
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateUserModal;

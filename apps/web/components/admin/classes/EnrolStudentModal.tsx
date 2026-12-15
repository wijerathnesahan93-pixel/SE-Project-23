'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { X, UserPlus, Search, CheckCircle2, UserCheck, Sparkles, BookOpen } from 'lucide-react';
import { EnrolStudentPayload, EnrolledStudent, ClassSubjectItem } from './types';

interface EnrolStudentModalProps {
  isOpen: boolean;
  classCohortName: string;
  availableStudents?: EnrolledStudent[];
  alreadyEnrolledCodes?: string[];
  classSubjects?: ClassSubjectItem[];
  onClose: () => void;
  onSubmit: (payload: EnrolStudentPayload) => void;
}

export const EnrolStudentModal: React.FC<EnrolStudentModalProps> = ({
  isOpen,
  classCohortName,
  availableStudents = [],
  alreadyEnrolledCodes = [],
  classSubjects = [],
  onClose,
  onSubmit,
}) => {
  // Mode: 'existing' | 'new'
  const [mode, setMode] = useState<'existing' | 'new'>('existing');

  // Existing student selection state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<EnrolledStudent | null>(null);

  // New student form state
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [userCode, setUserCode] = useState(
    () => `LPF-ST-${Math.floor(1000 + Math.random() * 9000)}`
  );
  const [email, setEmail] = useState('');
  const [rfidUid, setRfidUid] = useState(
    () => `8849-${Math.floor(2000 + Math.random() * 900)}-${String.fromCharCode(65 + Math.floor(Math.random() * 26))}`
  );
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setSelectedSubjectIds(classSubjects.map((s) => s.id));
    }
  }, [isOpen, classSubjects]);

  // Filter students who are not already enrolled in this class
  const filteredCandidates = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return availableStudents.filter((s) => {
      const alreadyInClass = alreadyEnrolledCodes.includes(s.userCode);
      if (alreadyInClass) return false;

      if (!q) return true;
      const matchName = `${s.firstName} ${s.lastName}`.toLowerCase().includes(q);
      const matchCode = s.userCode.toLowerCase().includes(q);
      const matchEmail = s.email.toLowerCase().includes(q);
      const matchRfid = s.rfidUid.toLowerCase().includes(q);
      return matchName || matchCode || matchEmail || matchRfid;
    });
  }, [availableStudents, alreadyEnrolledCodes, searchQuery]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (mode === 'existing') {
      if (!selectedStudent) {
        setError('Please select a student from the list.');
        return;
      }
      setError('');
      onSubmit({
        firstName: selectedStudent.firstName,
        lastName: selectedStudent.lastName,
        userCode: selectedStudent.userCode,
        email: selectedStudent.email,
        rfidUid: selectedStudent.rfidUid || rfidUid,
        subjectIds: classSubjects.length > 0 ? selectedSubjectIds : undefined,
      });
    } else {
      if (!firstName.trim() || !lastName.trim() || !email.trim()) {
        setError('Please provide student name and email.');
        return;
      }
      setError('');
      onSubmit({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        userCode: userCode.trim().toUpperCase(),
        email: email.trim().toLowerCase(),
        rfidUid: rfidUid.trim().toUpperCase(),
        subjectIds: classSubjects.length > 0 ? selectedSubjectIds : undefined,
      });
    }

    // Reset
    setSelectedStudent(null);
    setFirstName('');
    setLastName('');
    setEmail('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-xl border border-[#EAE7F0] overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EAE7F0]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] flex items-center justify-center font-bold">
              <UserPlus size={18} />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#24212D]">
                Add Student to Class
              </h3>
              <p className="text-xs text-[#777386]">
                Target Cohort: <strong className="text-[#24212D]">{classCohortName}</strong>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-[#777386] hover:text-[#24212D] hover:bg-[#F7F6FA] rounded-xl transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Tab Toggle: Select Existing vs Register New */}
        <div className="flex items-center p-1.5 mx-6 mt-4 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl">
          <button
            type="button"
            onClick={() => {
              setMode('existing');
              setError('');
            }}
            className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${
              mode === 'existing'
                ? 'bg-white text-[var(--brand-primary,#7655C9)] shadow-2xs'
                : 'text-[#777386] hover:text-[#24212D]'
            }`}
          >
            <UserCheck size={14} />
            <span>Select Existing Student ({filteredCandidates.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('new');
              setError('');
            }}
            className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${
              mode === 'new'
                ? 'bg-white text-[var(--brand-primary,#7655C9)] shadow-2xs'
                : 'text-[#777386] hover:text-[#24212D]'
            }`}
          >
            <UserPlus size={14} />
            <span>Register & Enrol New</span>
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 font-medium">
              {error}
            </div>
          )}

          {mode === 'existing' ? (
            /* Mode 1: Select Existing Registered Student */
            <div className="space-y-3">
              {/* Search Box */}
              <div className="flex items-center gap-2.5 px-3.5 py-2 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl transition-all focus-within:border-[var(--brand-primary,#7655C9)] focus-within:bg-white focus-within:ring-2 focus-within:ring-[var(--brand-ring,rgba(118,85,201,0.2))]">
                <Search size={15} className="text-[#777386] shrink-0" />
                <input
                  type="text"
                  placeholder="Search registered students by name, code, email..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-transparent border-none outline-none text-xs text-[#24212D] placeholder-[#777386]"
                />
              </div>

              {/* Student Candidate List */}
              <div className="border border-[#EAE7F0] rounded-xl overflow-hidden max-h-56 overflow-y-auto divide-y divide-[#F0EDF5]">
                {filteredCandidates.map((student) => {
                  const isChosen = selectedStudent?.id === student.id;
                  const fullName = `${student.firstName} ${student.lastName}`;

                  return (
                    <div
                      key={student.id}
                      onClick={() => setSelectedStudent(student)}
                      className={`p-3 flex items-center justify-between cursor-pointer transition-colors ${
                        isChosen
                          ? 'bg-[var(--brand-soft,#F0EBFA)] border-l-4 border-l-[#7655C9]'
                          : 'hover:bg-[#FAF9FD]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] font-bold text-xs flex items-center justify-center shrink-0">
                          {student.firstName[0]}
                          {student.lastName[0]}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#24212D] truncate">
                            {fullName}
                          </p>
                          <p className="text-[11px] text-[#777386] truncate">
                            <span className="text-[var(--brand-primary,#7655C9)] font-medium">{student.userCode}</span> · {student.email}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {student.rfidUid && (
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 bg-gray-100 text-[#24212D] rounded-md">
                            {student.rfidUid}
                          </span>
                        )}
                        {isChosen ? (
                          <CheckCircle2 size={18} className="text-[var(--brand-primary,#7655C9)]" />
                        ) : (
                          <div className="w-4 h-4 rounded-full border border-[#D1CADB]" />
                        )}
                      </div>
                    </div>
                  );
                })}

                {filteredCandidates.length === 0 && (
                  <div className="p-6 text-center text-xs text-[#777386]">
                    <p className="font-semibold text-[#24212D]">No available students found</p>
                    <p className="mt-1">
                      {availableStudents.length === 0
                        ? 'No students registered yet in User Management. Use "Register & Enrol New" tab above.'
                        : 'All registered students are already enrolled in this class.'}
                    </p>
                  </div>
                )}
              </div>

              {selectedStudent && (
                <div className="p-3 bg-[#FAF9FD] border border-[var(--brand-primary,#7655C9)]/20 rounded-xl text-xs space-y-1">
                  <p className="text-[var(--brand-primary,#7655C9)] font-bold">
                    ✓ Selected: {selectedStudent.firstName} {selectedStudent.lastName} ({selectedStudent.userCode})
                  </p>
                  <p className="text-[#777386] text-[11px]">
                    Digital QR: <strong className="text-[#24212D] font-mono">{selectedStudent.rfidUid || 'Auto-generated'}</strong>
                  </p>
                </div>
              )}
            </div>
          ) : (
            /* Mode 2: Register New Student from Scratch */
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
                    First Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Kavindi"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl focus:bg-white focus:border-[var(--brand-primary,#7655C9)] focus:ring-2 focus:ring-[var(--brand-ring,rgba(118,85,201,0.2))] outline-none transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
                    Last Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Perera"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl focus:bg-white focus:border-[var(--brand-primary,#7655C9)] focus:ring-2 focus:ring-[var(--brand-ring,rgba(118,85,201,0.2))] outline-none transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
                  Student Email Address *
                </label>
                <input
                  type="email"
                  required
                  placeholder="e.g. kavindi.p@lpf.edu.lk"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl focus:bg-white focus:border-[var(--brand-primary,#7655C9)] focus:ring-2 focus:ring-[var(--brand-ring,rgba(118,85,201,0.2))] outline-none transition-all"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
                    Student ID / Code
                  </label>
                  <input
                    type="text"
                    required
                    value={userCode}
                    onChange={(e) => setUserCode(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl focus:bg-white focus:border-[var(--brand-primary,#7655C9)] focus:ring-2 focus:ring-[var(--brand-ring,rgba(118,85,201,0.2))] outline-none transition-all font-mono"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold text-[#24212D] uppercase tracking-wider">
                      Digital QR Token
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const num = Math.floor(1000 + Math.random() * 9000);
                        const hex = Math.random().toString(36).substring(2, 5).toUpperCase();
                        setRfidUid(`QR-2026-ST-${num}-${hex}`);
                      }}
                      className="text-[10px] font-bold text-[var(--brand-primary,#7655C9)] hover:underline inline-flex items-center gap-1 cursor-pointer lowercase"
                    >
                      <Sparkles size={11} /> Auto-generate
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="Auto-generated if left blank"
                    value={rfidUid}
                    onChange={(e) => setRfidUid(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs font-bold text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl focus:bg-white focus:border-[var(--brand-primary,#7655C9)] focus:ring-2 focus:ring-[var(--brand-ring,rgba(118,85,201,0.2))] outline-none transition-all font-mono"
                  />
                </div>
              </div>
            </>
          )}

          {/* Optional Class Subject Selection */}
          {classSubjects.length > 0 && (
            <div className="pt-2 border-t border-[#F0EDF5] space-y-2">
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-1.5 text-xs font-bold text-[#24212D] uppercase tracking-wider">
                  <BookOpen size={13} className="text-[var(--brand-primary,#7655C9)]" />
                  <span>Class Subjects ({selectedSubjectIds.length}/{classSubjects.length})</span>
                </label>
                <div className="flex items-center gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setSelectedSubjectIds(classSubjects.map((s) => s.id))}
                    className="font-bold text-[var(--brand-primary,#7655C9)] hover:underline cursor-pointer"
                  >
                    All
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedSubjectIds([])}
                    className="font-semibold text-[#777386] hover:text-[#24212D] cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              </div>
              <p className="text-[11px] text-[#777386]">
                All class subjects are selected by default. Uncheck any optional subject this student will not study.
              </p>
              <div className="flex flex-wrap gap-1.5">
                {classSubjects.map((sbj) => {
                  const checked = selectedSubjectIds.includes(sbj.id);
                  return (
                    <button
                      key={sbj.id}
                      type="button"
                      onClick={() =>
                        setSelectedSubjectIds((prev) =>
                          prev.includes(sbj.id)
                            ? prev.filter((id) => id !== sbj.id)
                            : [...prev, sbj.id]
                        )
                      }
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                        checked
                          ? 'bg-[var(--brand-soft,#F0EBFA)] border-[var(--brand-primary,#7655C9)] text-[var(--brand-primary,#7655C9)]'
                          : 'bg-[#FAF9FD] border-[#EAE7F0] text-[#777386] hover:border-[#D1CADF]'
                      }`}
                    >
                      <span className="font-mono font-bold">{sbj.code}</span>
                      <span className="truncate max-w-[140px]">{sbj.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Action Footer */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#EAE7F0]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-[#777386] hover:text-[#24212D] hover:bg-[#F7F6FA] rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex items-center gap-1.5 px-5 py-2.5 bg-[var(--brand-primary,#7655C9)] text-white hover:bg-[var(--brand-strong,#6543B5)] rounded-xl text-xs font-bold transition-all shadow-xs"
            >
              <UserPlus size={16} />
              <span>{mode === 'existing' ? 'Enrol Selected Student' : 'Register & Enrol to Class'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

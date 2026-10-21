'use client';

import React, { useState } from 'react';
import { X, UserPlus, KeyRound } from 'lucide-react';
import { UserRoleType, UserAccount } from './types';

interface CreateUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (user: Partial<UserAccount> & { password?: string }) => void;
}

export const CreateUserModal: React.FC<CreateUserModalProps> = ({
  isOpen,
  onClose,
  onCreate,
}) => {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRoleType>('STUDENT');
  const [allocation, setAllocation] = useState('');
  const [rfidUid, setRfidUid] = useState('');
  const [password, setPassword] = useState('Password@123');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim() || !email.trim()) {
      setError('Please fill in First Name, Last Name, and Email.');
      return;
    }

    // Role-based default allocation if not specified
    let allocPrimary = allocation.trim();
    if (!allocPrimary) {
      if (role === 'STUDENT') allocPrimary = '2026 A/L Combined Stream';
      else if (role === 'TEACHER') allocPrimary = 'Faculty Department';
      else if (role === 'PARENT') allocPrimary = 'Parent Relationship';
      else allocPrimary = 'System Administrator';
    }

    onCreate({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: email.trim().toLowerCase(),
      role,
      allocationPrimary: allocPrimary,
      allocationSecondary: rfidUid.trim() ? `RFID UID: ${rfidUid.trim()}` : undefined,
      status: 'ACTIVE',
      password,
    });

    // Reset and close
    setFirstName('');
    setLastName('');
    setEmail('');
    setAllocation('');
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
            <div className="w-9 h-9 rounded-xl bg-[#F0EBFA] text-[#7655C9] flex items-center justify-center">
              <UserPlus size={18} />
            </div>
            <div>
              <h3 className="font-extrabold text-base text-[#24212D]">
                Register New User Account
              </h3>
              <p className="text-xs text-[#777386]">
                Add a new verified account to LPF IntelliLearn
              </p>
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
                className="w-full px-3.5 py-2 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs text-[#24212D] outline-none focus:border-[#7655C9] focus:bg-white transition-all"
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
                className="w-full px-3.5 py-2 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs text-[#24212D] outline-none focus:border-[#7655C9] focus:bg-white transition-all"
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
              placeholder="e.g. kavindi.p@lpf.edu.lk"
              className="w-full px-3.5 py-2 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs text-[#24212D] outline-none focus:border-[#7655C9] focus:bg-white transition-all"
            />
          </div>

          {/* Role & Academic Group */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#24212D] mb-1">
                User Role *
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRoleType)}
                className="w-full px-3 py-2 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs font-semibold text-[#24212D] outline-none focus:border-[#7655C9] focus:bg-white transition-all"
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
                  ? 'Assign Class / Cohort'
                  : role === 'TEACHER'
                  ? 'Subject Specialization'
                  : role === 'PARENT'
                  ? 'Linked Student Code'
                  : 'Role Scope'}
              </label>
              <input
                type="text"
                value={allocation}
                onChange={(e) => setAllocation(e.target.value)}
                placeholder={
                  role === 'STUDENT'
                    ? 'e.g. 2026 Combined Maths Batch'
                    : role === 'TEACHER'
                    ? 'e.g. Combined Mathematics'
                    : role === 'PARENT'
                    ? 'e.g. LPF-ST-0284'
                    : 'e.g. Full System Governance'
                }
                className="w-full px-3.5 py-2 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs text-[#24212D] outline-none focus:border-[#7655C9] focus:bg-white transition-all"
              />
            </div>
          </div>

          {/* RFID UID & Password */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#24212D] mb-1">
                RFID UID (Smart Card)
              </label>
              <input
                type="text"
                value={rfidUid}
                onChange={(e) => setRfidUid(e.target.value)}
                placeholder="e.g. 8849-2041-A"
                className="w-full px-3.5 py-2 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs text-[#24212D] outline-none focus:border-[#7655C9] focus:bg-white transition-all"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#24212D] mb-1">
                Initial Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs text-[#24212D] outline-none focus:border-[#7655C9] focus:bg-white transition-all"
              />
            </div>
          </div>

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
              className="px-5 py-2 bg-[#7655C9] text-white rounded-xl text-xs font-bold hover:bg-[#6543B5] transition-colors shadow-sm"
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

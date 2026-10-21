'use client';

import React, { useState } from 'react';
import { X, UserPlus, CreditCard } from 'lucide-react';
import { EnrolStudentPayload } from './types';

interface EnrolStudentModalProps {
  isOpen: boolean;
  classCohortName: string;
  onClose: () => void;
  onSubmit: (payload: EnrolStudentPayload) => void;
}

export const EnrolStudentModal: React.FC<EnrolStudentModalProps> = ({
  isOpen,
  classCohortName,
  onClose,
  onSubmit,
}) => {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [userCode, setUserCode] = useState(`LPF-ST-${Math.floor(1000 + Math.random() * 9000)}`);
  const [email, setEmail] = useState('');
  const [rfidUid, setRfidUid] = useState(`8849-${Math.floor(2000 + Math.random() * 900)}-${String.fromCharCode(65 + Math.floor(Math.random() * 26))}`);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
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
    });

    // Reset
    setFirstName('');
    setLastName('');
    setEmail('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-xl border border-[#EAE7F0] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EAE7F0]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#F0EBFA] text-[#7655C9] flex items-center justify-center font-bold">
              <UserPlus size={18} />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#24212D]">
                Enrol Student to Class
              </h3>
              <p className="text-xs text-[#777386]">
                Target Cohort: {classCohortName}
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

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 font-medium">
              {error}
            </div>
          )}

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
                className="w-full px-3.5 py-2.5 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl focus:bg-white focus:border-[#7655C9] focus:ring-2 focus:ring-[#7655C9]/10 outline-none transition-all"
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
                className="w-full px-3.5 py-2.5 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl focus:bg-white focus:border-[#7655C9] focus:ring-2 focus:ring-[#7655C9]/10 outline-none transition-all"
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
              className="w-full px-3.5 py-2.5 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl focus:bg-white focus:border-[#7655C9] focus:ring-2 focus:ring-[#7655C9]/10 outline-none transition-all"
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
                className="w-full px-3.5 py-2.5 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl focus:bg-white focus:border-[#7655C9] focus:ring-2 focus:ring-[#7655C9]/10 outline-none transition-all font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider flex items-center justify-between">
                <span>RFID Card UID</span>
                <span className="text-[10px] text-[#7655C9] lowercase font-normal flex items-center gap-1">
                  <CreditCard size={11} /> Auto-scanned
                </span>
              </label>
              <input
                type="text"
                required
                placeholder="e.g. 8849-2041-A"
                value={rfidUid}
                onChange={(e) => setRfidUid(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs font-bold text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl focus:bg-white focus:border-[#7655C9] focus:ring-2 focus:ring-[#7655C9]/10 outline-none transition-all font-mono"
              />
            </div>
          </div>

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
              className="flex items-center gap-1.5 px-5 py-2.5 bg-[#7655C9] text-white hover:bg-[#6543B5] rounded-xl text-xs font-bold transition-all shadow-xs"
            >
              <UserPlus size={16} />
              <span>Enrol to Class</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { 
  X, 
  Camera, 
  QrCode, 
  CheckCircle2, 
  AlertCircle, 
  RefreshCw, 
  FlipHorizontal,
  Volume2,
  VolumeX,
  Keyboard
} from 'lucide-react';
import jsQR from 'jsqr';
import { APIResponse } from '@lpf/shared';
import { fetchAPI } from '@/lib/api';
import { StudentAttendance } from './types';

interface MarkQrAttendanceData {
  recordId?: string;
  studentId?: string;
  studentName?: string;
  admissionNo?: string;
  date?: string;
  status?: string;
  source?: string;
  remarks?: string;
  alreadyMarked?: boolean;
  firstCheckInTime?: string | null;
}

type MarkQrAttendanceResponse = APIResponse<MarkQrAttendanceData> & {
  alreadyMarked?: boolean;
  message?: string;
};

type WindowWithWebkitAudio = Window & {
  webkitAudioContext?: typeof AudioContext;
};

function getErrorName(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'name' in err) {
    return String(err.name);
  }
  return '';
}

interface WebcamScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  students: StudentAttendance[];
  onAttendanceMarked: () => void;
}

export const WebcamScannerModal: React.FC<WebcamScannerModalProps> = ({
  isOpen,
  onClose,
  students,
  onAttendanceMarked,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scanAnimFrameRef = useRef<number | null>(null);
  const isScanningRef = useRef(false);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const [hasCamera, setHasCamera] = useState(true);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('environment');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [, setIsScanning] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [activeTab, setActiveTab] = useState<'camera' | 'manual'>('camera');
  const [cameraRetryTick, setCameraRetryTick] = useState(0);

  // Success scan state
  const [scannedStudent, setScannedStudent] = useState<{
    name: string;
    admissionNo: string;
    qrToken: string;
    time: string;
    alreadyMarked?: boolean;
    firstCheckInTime?: string | null;
  } | null>(null);

  // Scan error feedback state
  const [scanError, setScanError] = useState<string | null>(null);

  // Reset scan locking and states whenever modal is opened or closed
  useEffect(() => {
    if (isOpen) {
      isScanningRef.current = false;
      setIsScanning(false);
      setScannedStudent(null);
      setScanError(null);
      setManualCode('');
    }
    return () => {
      if (resetTimerRef.current) {
        clearTimeout(resetTimerRef.current);
        resetTimerRef.current = null;
      }
    };
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, []);

  // Play audio chime using Web Audio API (Zero external assets needed)
  const playSuccessBeep = useCallback(() => {
    if (!soundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || (window as WindowWithWebkitAudio).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime); // A5 note
      osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.15); // E6 note
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.25);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.25);
    } catch {
      // AudioContext blocked by browser policy
    }
  }, [soundEnabled]);

  // Process a detected QR code string
  const handleCodeDetected = useCallback(async (codeString: string) => {
    if (!codeString || isScanningRef.current) return;
    isScanningRef.current = true;
    setIsScanning(true);
    setScanError(null);

    const cleanCode = codeString.trim();

    // Match locally if available to obtain studentId upfront
    const matched = students.find((s) =>
      (s.rfid_card_uid && s.rfid_card_uid.toLowerCase() === cleanCode.toLowerCase()) ||
      (s.admissionNo && s.admissionNo.toLowerCase() === cleanCode.toLowerCase()) ||
      (s.student_id && s.student_id.toLowerCase() === cleanCode.toLowerCase()) ||
      `${s.first_name} ${s.last_name}`.toLowerCase() === cleanCode.toLowerCase()
    );

    try {
      // Always call the backend via fetchAPI to route to Express API port with auth headers
      const res: MarkQrAttendanceResponse = await fetchAPI<MarkQrAttendanceData>('/admin/attendance/mark', {
        method: 'POST',
        body: JSON.stringify({
          studentId: matched?.student_id,
          qrCode: cleanCode,
          status: 'PRESENT',
          source: 'QR_WEBCAM',
          remarks: `Webcam QR Scan • Terminal Gate A (${cleanCode})`,
        }),
      });

      if (res.success && res.data) {
        playSuccessBeep();
        const nowStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
        const isAlready = Boolean(res.data.alreadyMarked || res.alreadyMarked);

        setScannedStudent({
          name: res.data.studentName || (matched ? `${matched.first_name} ${matched.last_name}` : cleanCode),
          admissionNo: res.data.admissionNo || matched?.admissionNo || res.data.studentId || 'STUDENT',
          qrToken: cleanCode,
          time: nowStr,
          alreadyMarked: isAlready,
          firstCheckInTime: res.data.firstCheckInTime,
        });

        onAttendanceMarked();

        // Keep success badge visible for 2.5 seconds then resume scanning
        if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
        resetTimerRef.current = setTimeout(() => {
          setScannedStudent(null);
          setIsScanning(false);
          isScanningRef.current = false;
        }, 2500);
      } else {
        const errorMsg = res.error?.message || res.message || 'Invalid or unregistered QR code.';
        console.warn('QR attendance rejected:', errorMsg);
        setScanError(errorMsg);
        if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
        resetTimerRef.current = setTimeout(() => {
          setScanError(null);
          setIsScanning(false);
          isScanningRef.current = false;
        }, 2500);
      }
    } catch (err: unknown) {
      console.error('Failed to post attendance scan:', err);
      setScanError(err instanceof Error && err.message ? err.message : 'Connection failed while recording attendance.');
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
      resetTimerRef.current = setTimeout(() => {
        setScanError(null);
        setIsScanning(false);
        isScanningRef.current = false;
      }, 2500);
    }
  }, [students, playSuccessBeep, onAttendanceMarked]);

  // Start Camera Feed
  useEffect(() => {
    if (!isOpen || activeTab !== 'camera') {
      if (videoRef.current && videoRef.current.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach((track) => track.stop());
        videoRef.current.srcObject = null;
      }
      return;
    }

    let isCancelled = false;
    let stream: MediaStream | null = null;
    setCameraError(null);

    const stopStream = (targetStream: MediaStream | null) => {
      if (!targetStream) return;
      targetStream.getTracks().forEach((track) => track.stop());
    };

    const startCamera = async () => {
      try {
        if (typeof window !== 'undefined' && !window.isSecureContext) {
          setHasCamera(false);
          setCameraError('Camera access requires HTTPS or http://localhost:3000. Please open the app via http://localhost:3000.');
          return;
        }
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          setHasCamera(false);
          setCameraError('Webcam API is not supported in this browser.');
          return;
        }

        let acquiredStream: MediaStream | null = null;
        try {
          acquiredStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode, width: { ideal: 640 }, height: { ideal: 480 } },
          });
        } catch (constraintErr: unknown) {
          // Fallback for desktop/laptop webcams that reject facingMode: 'environment'
          const errName = getErrorName(constraintErr);
          if (errName === 'OverconstrainedError' || errName === 'NotFoundError') {
            acquiredStream = await navigator.mediaDevices.getUserMedia({ video: true });
          } else {
            throw constraintErr;
          }
        }

        if (isCancelled) {
          stopStream(acquiredStream);
          return;
        }
        stream = acquiredStream;

        if (videoRef.current && stream) {
          videoRef.current.srcObject = stream;
          videoRef.current.setAttribute('playsinline', 'true');
          await videoRef.current.play();
          if (isCancelled) {
            stopStream(stream);
            videoRef.current.srcObject = null;
            return;
          }
          setHasCamera(true);
          setCameraError(null);
        }
      } catch (err: unknown) {
        if (isCancelled) return;
        console.warn('Webcam access error:', err);
        setHasCamera(false);
        setCameraError(
          getErrorName(err) === 'NotAllowedError'
            ? 'Camera permission denied. Click "Allow Camera / Retry" below or enable camera access for this site in your browser address bar.'
            : 'No physical webcam detected or camera is currently in use by another app.'
        );
      }
    };

    startCamera();
    const videoEl = videoRef.current;

    return () => {
      isCancelled = true;
      stopStream(stream);
      if (videoEl && videoEl.srcObject) {
        stopStream(videoEl.srcObject as MediaStream);
        videoEl.srcObject = null;
      }
    };
  }, [isOpen, facingMode, activeTab, cameraRetryTick]);

  // Throttled frame analysis (~150ms interval) using jsQR to avoid 60fps main-thread CPU blocking
  useEffect(() => {
    if (!isOpen || !hasCamera || activeTab !== 'camera') return;

    let lastScanTime = 0;
    const SCAN_INTERVAL_MS = 150;

    const scanFrame = (timestamp: number) => {
      if (timestamp - lastScanTime >= SCAN_INTERVAL_MS) {
        lastScanTime = timestamp;
        const video = videoRef.current;
        const canvas = canvasRef.current;

        if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA && !isScanningRef.current && !scannedStudent) {
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (ctx) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(imageData.data, imageData.width, imageData.height, {
              inversionAttempts: 'dontInvert',
            });

            if (code && code.data) {
              handleCodeDetected(code.data);
            }
          }
        }
      }

      scanAnimFrameRef.current = requestAnimationFrame(scanFrame);
    };

    scanAnimFrameRef.current = requestAnimationFrame(scanFrame);

    return () => {
      if (scanAnimFrameRef.current) {
        cancelAnimationFrame(scanAnimFrameRef.current);
      }
    };
  }, [isOpen, hasCamera, activeTab, scannedStudent, handleCodeDetected]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl border border-[#EAE7F0] shadow-2xl w-full max-w-lg overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-[#F0EDF5] flex items-center justify-between bg-[#FAF9FD]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] flex items-center justify-center">
              <Camera size={18} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#24212D]">Webcam Student QR Scanner</h3>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSoundEnabled(!soundEnabled)}
              title={soundEnabled ? 'Mute Chime' : 'Enable Chime'}
              className="p-1.5 text-[#777386] hover:text-[#24212D] hover:bg-gray-100 rounded-lg transition-colors"
            >
              {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-[#777386] hover:text-[#24212D] hover:bg-gray-100 rounded-lg transition-colors"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex border-b border-[#F0EDF5] bg-[#FAF9FD]/50 px-4 pt-2">
          <button
            type="button"
            onClick={() => setActiveTab('camera')}
            className={`pb-2 px-3 text-xs font-bold border-b-2 transition-all flex items-center gap-1.5 ${
              activeTab === 'camera'
                ? 'border-[var(--brand-primary,#7655C9)] text-[var(--brand-primary,#7655C9)]'
                : 'border-transparent text-[#777386] hover:text-[#24212D]'
            }`}
          >
            <Camera size={14} />
            Live Camera Feed
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('manual')}
            className={`pb-2 px-3 text-xs font-bold border-b-2 transition-all flex items-center gap-1.5 ${
              activeTab === 'manual'
                ? 'border-[var(--brand-primary,#7655C9)] text-[var(--brand-primary,#7655C9)]'
                : 'border-transparent text-[#777386] hover:text-[#24212D]'
            }`}
          >
            <Keyboard size={14} />
            Manual QR / Token Entry
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 flex flex-col items-center justify-center">
          {activeTab === 'camera' ? (
            <div className="w-full flex flex-col items-center">
              {/* Video Scanner Container */}
              <div className="relative w-full max-w-sm h-64 bg-gray-950 rounded-2xl overflow-hidden shadow-inner flex items-center justify-center border border-gray-800">
                {hasCamera ? (
                  <>
                    <video
                      ref={videoRef}
                      className="w-full h-full object-cover"
                      muted
                    />
                    <canvas ref={canvasRef} className="hidden" />

                    {/* Laser Target Box Overlay */}
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div className="relative w-44 h-44 border-2 border-emerald-400/80 rounded-2xl shadow-[0_0_20px_rgba(52,211,153,0.3)] flex items-center justify-center">
                        {/* Animated Laser Scan Line */}
                        <div className="absolute top-0 left-0 right-0 h-0.5 bg-emerald-400 shadow-[0_0_8px_#34d399] animate-[bounce_2s_infinite]" />
                        <span className="text-[10px] font-bold text-white/70 bg-black/50 px-2 py-0.5 rounded-full backdrop-blur-xs">
                          Align QR Code
                        </span>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="p-6 text-center text-white space-y-3">
                    <div className="w-10 h-10 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center mx-auto">
                      <AlertCircle size={22} />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-white">Webcam Not Active</p>
                      <p className="text-[11px] text-gray-400 max-w-xs mt-1">
                        {cameraError || 'Please allow webcam access or switch to Manual QR Entry tab.'}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setHasCamera(true);
                          setCameraError(null);
                          setCameraRetryTick((n) => n + 1);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-500 flex items-center gap-1.5 cursor-pointer"
                      >
                        <RefreshCw size={13} />
                        Allow Camera / Retry
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('manual')}
                        className="px-3 py-1.5 rounded-lg bg-[var(--brand-primary,#7655C9)] text-white text-xs font-bold hover:opacity-90 cursor-pointer"
                      >
                        Use Manual QR / Token
                      </button>
                    </div>
                  </div>
                )}

                {/* Instant Success / Already Checked In Overlay Popup */}
                {scannedStudent && (
                  <div className={`absolute inset-0 ${
                    scannedStudent.alreadyMarked ? 'bg-blue-950/95' : 'bg-emerald-950/95'
                  } backdrop-blur-xs flex flex-col items-center justify-center p-4 text-center text-white animate-in zoom-in-95 duration-150`}>
                    <div className={`w-12 h-12 rounded-full ${
                      scannedStudent.alreadyMarked ? 'bg-blue-500' : 'bg-emerald-500'
                    } text-white flex items-center justify-center mb-2 shadow-lg animate-bounce`}>
                      <CheckCircle2 size={26} />
                    </div>
                    <span className={`text-[11px] font-bold uppercase tracking-wider ${
                      scannedStudent.alreadyMarked ? 'text-blue-300' : 'text-emerald-300'
                    }`}>
                      {scannedStudent.alreadyMarked ? 'Already Checked In for Today' : 'Attendance Recorded Successfully'}
                    </span>
                    <h4 className="text-base font-extrabold text-white mt-0.5">
                      {scannedStudent.name}
                    </h4>
                    <p className={`text-xs ${
                      scannedStudent.alreadyMarked ? 'text-blue-200' : 'text-emerald-200'
                    } mt-0.5`}>
                      {scannedStudent.admissionNo} • {scannedStudent.alreadyMarked && scannedStudent.firstCheckInTime ? `First Check-in: ${scannedStudent.firstCheckInTime} (Re-verified)` : scannedStudent.time}
                    </p>
                    <span className={`text-[10px] ${
                      scannedStudent.alreadyMarked ? 'text-blue-300 bg-blue-900/60' : 'text-emerald-300 bg-emerald-900/60'
                    } font-mono mt-1 px-2 py-0.5 rounded`}>
                      QR: {scannedStudent.qrToken}
                    </span>
                  </div>
                )}

                {/* Instant Error Overlay Popup */}
                {scanError && (
                  <div className="absolute inset-0 bg-rose-950/90 backdrop-blur-xs flex flex-col items-center justify-center p-4 text-center text-white animate-in zoom-in-95 duration-150">
                    <div className="w-12 h-12 rounded-full bg-rose-500 text-white flex items-center justify-center mb-2 shadow-lg animate-bounce">
                      <AlertCircle size={26} />
                    </div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-rose-300">
                      Attendance Scan Failed
                    </span>
                    <p className="text-xs text-rose-200 mt-1 max-w-xs px-2">
                      {scanError}
                    </p>
                  </div>
                )}
              </div>

              {/* Controls below camera */}
              <div className="flex items-center justify-between w-full max-w-sm mt-3 px-1 text-xs text-[#777386]">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  Scanner Ready • Auto-detect
                </span>

                <button
                  type="button"
                  onClick={() => setFacingMode(facingMode === 'user' ? 'environment' : 'user')}
                  className="flex items-center gap-1 text-[var(--brand-primary,#7655C9)] font-semibold hover:underline"
                >
                  <FlipHorizontal size={13} />
                  Flip Camera
                </button>
              </div>
            </div>
          ) : (
            /* Manual QR / Token Entry Tab */
            <div className="w-full space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#24212D] mb-1">
                  Enter Student QR Token or Admission No
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <QrCode size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#777386]" />
                    <input
                      type="text"
                      placeholder="e.g. 8849-3016-F or LPF-ST-0426"
                      value={manualCode}
                      onChange={(e) => setManualCode(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 text-xs bg-[#FAF9FD] border border-[#EAE7F0] rounded-xl text-[#24212D] focus:outline-none focus:border-[var(--brand-primary,#7655C9)] focus:bg-white"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (manualCode) {
                        handleCodeDetected(manualCode);
                        setManualCode('');
                      }
                    }}
                    className="px-4 py-2 bg-[var(--brand-primary,#7655C9)] text-white text-xs font-bold rounded-xl hover:opacity-90"
                  >
                    Submit
                  </button>
                </div>
                {scanError && (
                  <p className="text-xs text-rose-600 font-medium mt-1.5">⚠️ {scanError}</p>
                )}
                {scannedStudent && (
                  <p className={`text-xs font-medium mt-1.5 ${
                    scannedStudent.alreadyMarked ? 'text-blue-600' : 'text-emerald-600'
                  }`}>
                    {scannedStudent.alreadyMarked 
                      ? `ℹ️ Already checked in for today: ${scannedStudent.name} (${scannedStudent.admissionNo}) at ${scannedStudent.firstCheckInTime || scannedStudent.time}`
                      : `✓ Marked Present: ${scannedStudent.name} (${scannedStudent.admissionNo})`
                    }
                  </p>
                )}
              </div>

              {/* Quick Sample Students (Development / Demo only) */}
              {process.env.NODE_ENV !== 'production' && (
                <div className="pt-2 border-t border-[#F0EDF5]">
                  <span className="text-[11px] font-bold text-[#777386] block mb-2">
                    Quick Select Student (Click to Scan):
                  </span>
                  <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto">
                    {students.slice(0, 6).map((s) => (
                      <button
                        key={s.student_id}
                        type="button"
                        onClick={() => handleCodeDetected(s.rfid_card_uid)}
                        className="p-2 text-left rounded-xl border border-[#EAE7F0] hover:border-[var(--brand-primary,#7655C9)] hover:bg-[var(--brand-soft,#F0EBFA)] transition-all text-xs"
                      >
                        <div className="font-bold text-[#24212D] truncate">
                          {s.first_name} {s.last_name}
                        </div>
                        <div className="text-[10px] text-[#777386] font-mono">
                          QR: {s.rfid_card_uid}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-[#FAF9FD] border-t border-[#F0EDF5] flex items-center justify-between text-xs text-[#777386]">
          <span>Source: Digital QR & Web Camera</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl border border-[#EAE7F0] text-xs font-bold text-[#555062] hover:bg-gray-100"
          >
            Close Scanner
          </button>
        </div>
      </div>
    </div>
  );
};

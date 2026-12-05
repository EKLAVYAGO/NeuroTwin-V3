'use client';

import { useEffect } from 'react';
import { Camera, CameraOff } from 'lucide-react';
import { useWebcam } from '@/hooks/useWebcam';
import { StatusBadge } from '@/components/ui/StatusBadge';

interface WebcamVerificationProps {
  onReady?: () => void;
  compact?: boolean;
  autoStart?: boolean;
}

export function WebcamVerification({
  onReady,
  compact = false,
  autoStart = false,
}: WebcamVerificationProps) {
  const { videoRef, isActive, error, startWebcam, stopWebcam } = useWebcam();

  useEffect(() => {
    if (isActive && onReady) onReady();
  }, [isActive, onReady]);

  useEffect(() => {
    if (autoStart) {
      startWebcam();
    }
    return () => stopWebcam();
  }, [autoStart, startWebcam, stopWebcam]);

  return (
    <div className="rounded-lg border border-[#27272A] bg-[#111113] overflow-hidden">
      <div
        className={`relative ${compact ? 'aspect-[16/7]' : 'aspect-video'} bg-[#09090B]`}
      >
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-200 ${
            isActive ? 'opacity-100' : 'opacity-0'
          }`}
          style={{ transform: 'scaleX(-1)' }}
        />

        {!isActive && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#09090B]">
            <div className="w-9 h-9 rounded-md bg-[#18181B] border border-[#27272A] flex items-center justify-center text-[#71717A]">
              <CameraOff size={16} strokeWidth={1.5} />
            </div>
            <p className="text-xs font-mono text-[#71717A]">Camera inactive</p>
          </div>
        )}

        {isActive && (
          <div className="absolute bottom-3 left-3">
            <StatusBadge status="verified" label="Live Verified" />
          </div>
        )}

        {error && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#09090B]/90 p-4">
            <p className="text-xs text-rose-400 text-center">{error}</p>
          </div>
        )}
      </div>

      <div className="px-3.5 py-2.5 border-t border-[#27272A] bg-[#18181B] flex items-center justify-between">
        <span className="text-[11px] font-mono uppercase tracking-wider text-[#71717A]">
          {isActive ? 'Presence Verified' : 'Camera Required'}
        </span>
        <button
          type="button"
          onClick={isActive ? stopWebcam : startWebcam}
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium border transition-colors duration-150 ${
            isActive
              ? 'bg-rose-500/10 text-rose-400 border-rose-500/25 hover:bg-rose-500/20'
              : 'bg-[#F4F4F5] text-[#09090B] border-transparent hover:bg-[#E4E4E7]'
          }`}
        >
          {isActive ? (
            <CameraOff size={13} strokeWidth={1.5} />
          ) : (
            <Camera size={13} strokeWidth={1.5} />
          )}
          <span>{isActive ? 'Stop Camera' : 'Enable Camera'}</span>
        </button>
      </div>
    </div>
  );
}

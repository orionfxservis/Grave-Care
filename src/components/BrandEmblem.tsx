import React, { Component, ReactNode, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileWarning,
  ImageOff,
  XCircle,
} from 'lucide-react';
import { BookingStatus, Language, VerificationStatus } from '../types/app';
import { getBookingStatusLabel, getVerificationStatusLabel } from '../data/i18n';

export function BrandEmblem({
  size = 56,
  inverted = false,
  className = '',
}: {
  size?: number;
  inverted?: boolean;
  className?: string;
}) {
  const stroke = inverted ? '#F7F5EF' : '#183F32';
  const accent = '#D8C7A2';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Subtle architectural sanctuary arch */}
      <path
        d="M12 52V28C12 16.5 21 9 32 6C43 9 52 16.5 52 28V52"
        stroke={stroke}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M8 52H56"
        stroke={accent}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* Gentle central botanical leaf / cypress motif */}
      <path
        d="M32 48V22"
        stroke={stroke}
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M32 39C25 37 22 31 23 24C29 25 32 31 32 39Z"
        stroke={stroke}
        strokeWidth="1.9"
        strokeLinejoin="round"
        fill={inverted ? 'rgba(216,199,162,0.2)' : 'rgba(24,63,50,0.08)'}
      />
      <path
        d="M32 35C39 33 42 27 41 20C35 21 32 27 32 35Z"
        stroke={stroke}
        strokeWidth="1.9"
        strokeLinejoin="round"
        fill={inverted ? 'rgba(216,199,162,0.2)' : 'rgba(24,63,50,0.08)'}
      />
      <circle cx="32" cy="15" r="2.2" fill={accent} />
    </svg>
  );
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackTitle,
}: {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#183F32]/10 via-[#EFE8D8] to-[#D8C7A2]/30 text-[#183F32] p-4 ${className}`}
        role="img"
        aria-label={alt}
      >
        <ImageOff className="w-6 h-6 opacity-50 mb-1.5" />
        <span className="text-xs font-medium text-center opacity-75">
          {fallbackTitle || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function VerificationStatusLabel({
  status,
  lang,
}: {
  status: VerificationStatus;
  lang: Language;
}) {
  const label = getVerificationStatusLabel(status, lang);
  const config: Record<
    VerificationStatus,
    { color: string; Icon: React.ComponentType<{ className?: string }> }
  > = {
    verified: { color: 'text-[#183F32]', Icon: CheckCircle2 },
    under_review: { color: 'text-[#8A611C]', Icon: Clock },
    pending_verification: { color: 'text-[#65716B]', Icon: Clock },
    additional_documents_required: { color: 'text-[#9B4D18]', Icon: FileWarning },
    rejected: { color: 'text-[#9E2A2B]', Icon: XCircle },
  };
  const { color, Icon } = config[status];

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${color}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{label}</span>
    </span>
  );
}

export function BookingStatusLabel({
  status,
  lang,
}: {
  status: BookingStatus;
  lang: Language;
}) {
  const label = getBookingStatusLabel(status, lang);
  const isDone = status === 'photos_uploaded' || status === 'service_completed';
  const isCancelled = status === 'cancelled';
  const color = isCancelled
    ? 'text-[#9E2A2B]'
    : isDone
      ? 'text-[#183F32]'
      : 'text-[#8A611C]';

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${color}`}>
      {isCancelled ? (
        <XCircle className="w-3.5 h-3.5 shrink-0" />
      ) : isDone ? (
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
      ) : (
        <Clock className="w-3.5 h-3.5 shrink-0" />
      )}
      <span>{label}</span>
    </span>
  );
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F5EF] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white rounded-2xl border border-[#E6DFD1] p-6 space-y-4">
            <div className="flex items-center gap-2.5 text-[#9E2A2B]">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <h2 className="text-base font-semibold">Something went wrong</h2>
            </div>
            <p className="text-sm text-[#414B47] leading-relaxed">
              We encountered an issue while loading your records. Please refresh to reconnect.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full h-11 rounded-xl bg-[#183F32] text-[#F7F5EF] text-sm font-medium hover:bg-[#112D23] transition-colors"
            >
              Reload Grave Care
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

/** Logo provinsi, logo sekolah, dan kop surat resmi SMK Negeri 1 Gombong. */
import React, { useState } from 'react';
import { APP_CONFIG } from '../../config/appConfig';
import type { TeacherProfile } from '../../types';

export const JatengLogo: React.FC<{ size?: number; className?: string }> = ({ size = 68, className = '' }) => {
  const [imgError, setImgError] = useState(false);

  if (!imgError) {
    return (
      <img
        src={APP_CONFIG.schoolDefault.logoJatengUrl}
        alt="Logo Provinsi Jawa Tengah"
        width={size}
        height={size}
        onError={() => setImgError(true)}
        className={`object-contain select-none ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }

  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
      <path d="M32 4L56 16V34C56 48 32 60 32 60C32 60 8 48 8 34V16L32 4Z" fill="#173B70" stroke="#FBBF24" strokeWidth="2.5" />
      <polygon points="32,12 35,21 44,21 37,26 39,35 32,30 25,35 27,26 20,21 29,21" fill="#FBBF24" />
      <text x="32" y="48" textAnchor="middle" fill="#FFFFFF" fontSize="8" fontWeight="bold">JATENG</text>
    </svg>
  );
};

export const SchoolLogo: React.FC<{ size?: number; className?: string }> = ({ size = 44, className = '' }) => {
  const [imgError, setImgError] = useState(false);

  if (!imgError) {
    return (
      <img
        src={APP_CONFIG.schoolDefault.logoUrl}
        alt="Logo SMK Negeri 1 Gombong"
        width={size}
        height={size}
        onError={() => setImgError(true)}
        className={`object-contain select-none ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }

  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
      <circle cx="32" cy="32" r="30" fill="#173B70" stroke="#178C8C" strokeWidth="3" />
      <path d="M32 10L48 20V38C48 47 32 54 32 54C32 54 16 47 16 38V20L32 10Z" fill="#FFFFFF" fillOpacity="0.15" />
      <circle cx="32" cy="31" r="10" stroke="#FFFFFF" strokeWidth="3" />
    </svg>
  );
};

export const KopSuratInstansi: React.FC<{ teacher: TeacherProfile; subtitle?: string }> = ({ teacher, subtitle }) => (
  <div className="border-b-4 border-double border-slate-900 pb-3 mb-5 text-slate-900">
    <div className="flex items-center justify-between gap-3 sm:gap-5">
      <div className="shrink-0">
        <JatengLogo size={74} />
      </div>
      <div className="text-center flex-1 leading-snug">
        <p className="text-xs sm:text-sm font-semibold tracking-wide uppercase">
          {APP_CONFIG.schoolDefault.pemerintah}
        </p>
        <p className="text-xs sm:text-sm font-bold tracking-wide uppercase">
          {APP_CONFIG.schoolDefault.dinas}
        </p>
        <h2 className="text-sm sm:text-lg font-extrabold tracking-wide uppercase mt-0.5 leading-tight">
          SEKOLAH MENENGAH KEJURUAN NEGERI 1
          <br />
          GOMBONG
        </h2>
        <p className="text-[10px] sm:text-xs text-slate-800 mt-0.5">
          {teacher.alamatSekolah || APP_CONFIG.schoolDefault.alamat} Telepon {teacher.teleponSekolah || APP_CONFIG.schoolDefault.telepon}
        </p>
        <p className="text-[10px] sm:text-xs text-slate-800">
          Faksimile {APP_CONFIG.schoolDefault.faksimile} Surat Elektronik {APP_CONFIG.schoolDefault.email}
        </p>
      </div>
      <div className="shrink-0">
        <SchoolLogo size={74} />
      </div>
    </div>
    {subtitle && (
      <div className="mt-3 pt-2 border-t border-slate-400 text-center">
        <h3 className="text-sm sm:text-base font-bold uppercase tracking-wide">{subtitle}</h3>
      </div>
    )}
  </div>
);

/** Tanggal kalender dan jam menurut zona waktu aplikasi (Asia/Jakarta). */
import { APP_CONFIG } from '../config/appConfig';

// Tanggal kalender (YYYY-MM-DD) menurut zona waktu aplikasi (Asia/Jakarta), BUKAN UTC.
// toISOString() memakai UTC sehingga pukul 00.00-06.59 WIB akan menghasilkan tanggal kemarin.
// Timestamp teknis (lastUpdated, sinkronisasi) tetap memakai ISO 8601 UTC.
export const calendarDateISO = (d: Date = new Date()): string => {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: APP_CONFIG.timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(d);
    const get = (t: string) => parts.find((x) => x.type === t)?.value || '';
    const y = get('year');
    const m = get('month');
    const day = get('day');
    if (y && m && day) return `${y}-${m}-${day}`;
  } catch {
    // Intl/zona waktu tidak tersedia: pakai tanggal lokal perangkat
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export const todayISO = () => calendarDateISO();

export const currentMonthISO = () => todayISO().substring(0, 7);

export const formatTanggalID = (d: Date = new Date()): string =>
  d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: APP_CONFIG.timezone });

export const formatJamID = (d: Date = new Date()): string =>
  d.toLocaleTimeString('id-ID', { timeZone: APP_CONFIG.timezone });

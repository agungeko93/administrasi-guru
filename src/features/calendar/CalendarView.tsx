/** Layar Kalender Pendidikan. */
import React, { useState } from 'react';
import { Edit3, Trash2 } from 'lucide-react';
import type { AgendaCategory, CalendarEvent } from '../../types';
import { todayISO } from '../../utils/date';
import { uid } from '../../utils/id';

export const CalendarView: React.FC<{
  events: CalendarEvent[];
  semester: 'Ganjil' | 'Genap';
  dark: boolean;
  onAdd: (e: CalendarEvent) => void;
  onUpdate: (e: CalendarEvent) => void;
  onDelete: (id: string) => void;
}> = ({ events, semester, dark, onAdd, onUpdate, onDelete }) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [judul, setJudul] = useState('');
  const [tanggalMulai, setTanggalMulai] = useState(todayISO());
  const [tanggalSelesai, setTanggalSelesai] = useState(todayISO());
  const [kategori, setKategori] = useState<AgendaCategory>('Praktik Bengkel');
  const [keterangan, setKeterangan] = useState('');
  const [formError, setFormError] = useState('');

  const badgeColor: Record<AgendaCategory, string> = {
    'Hari Efektif': 'bg-emerald-100 text-emerald-800',
    'Libur Nasional': 'bg-rose-100 text-rose-800',
    'Libur Sekolah': 'bg-orange-100 text-orange-800',
    'Kegiatan Sekolah': 'bg-blue-100 text-blue-800',
    'Asesmen': 'bg-purple-100 text-purple-800',
    'Praktik Bengkel': 'bg-teal-100 text-teal-800',
    'Kegiatan Industri': 'bg-indigo-100 text-indigo-800',
    'Lainnya': 'bg-slate-100 text-slate-800',
  };

  const resetForm = () => {
    setEditingId(null);
    setFormError('');
    setJudul('');
    setTanggalMulai(todayISO());
    setTanggalSelesai(todayISO());
    setKategori('Praktik Bengkel');
    setKeterangan('');
  };

  const handleEdit = (ev: CalendarEvent) => {
    setEditingId(ev.id);
    setJudul(ev.judul);
    setTanggalMulai(ev.tanggalMulai);
    setTanggalSelesai(ev.tanggalSelesai);
    setKategori(ev.kategori);
    setKeterangan(ev.keterangan || '');
  };

  const inputCls = `w-full px-3.5 py-2.5 rounded-xl border text-sm min-h-[44px] ${
    dark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
  }`;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!judul.trim()) return;
          if (!tanggalMulai || !tanggalSelesai) {
            setFormError('Tanggal mulai dan tanggal selesai wajib diisi.');
            return;
          }
          if (tanggalSelesai < tanggalMulai) {
            setFormError('Tanggal selesai tidak boleh lebih awal dari tanggal mulai.');
            return;
          }
          setFormError('');
          if (editingId) {
            onUpdate({ id: editingId, judul, tanggalMulai, tanggalSelesai, kategori, semester, keterangan });
          } else {
            onAdd({ id: uid('cal'), judul, tanggalMulai, tanggalSelesai, kategori, semester, keterangan });
          }
          resetForm();
        }}
        className={`p-5 rounded-2xl border space-y-4 h-fit ${dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200'}`}
      >
        <h3 className="font-bold text-base">{editingId ? 'Edit Agenda Pendidikan' : 'Tambah Agenda Pendidikan'}</h3>
        <div>
          <label className="block text-xs font-semibold mb-1">Judul Agenda *</label>
          <input required className={inputCls} value={judul} onChange={(e) => setJudul(e.target.value)} placeholder="Contoh: Uji Kompetensi Keahlian TSM" />
          <p className="text-[11px] text-slate-400 mt-1">Nama kegiatan akademik, asesmen, atau jadwal bengkel.</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Tanggal Mulai</label>
            <input type="date" className={inputCls} value={tanggalMulai} onChange={(e) => setTanggalMulai(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Tanggal Selesai</label>
            <input type="date" className={inputCls} value={tanggalSelesai} onChange={(e) => setTanggalSelesai(e.target.value)} />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Kategori</label>
          <select className={inputCls} value={kategori} onChange={(e) => setKategori(e.target.value as AgendaCategory)}>
            {Object.keys(badgeColor).map((k) => (
              <option key={k} value={k}>{k}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Keterangan</label>
          <input className={inputCls} value={keterangan} onChange={(e) => setKeterangan(e.target.value)} placeholder="Catatan tambahan lokasi/kelas..." />
        </div>
        {formError && (
          <div className="p-3 rounded-xl bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs font-semibold" role="alert">
            {formError}
          </div>
        )}
        <div className="flex gap-2">
          <button type="submit" className="flex-1 py-2.5 rounded-xl bg-[#173B70] text-white font-semibold text-sm min-h-[44px]">
            {editingId ? 'Simpan Perubahan' : '+ Simpan Agenda'}
          </button>
          {editingId && (
            <button type="button" onClick={resetForm} className="px-4 py-2.5 rounded-xl border text-sm font-semibold">
              Batal
            </button>
          )}
        </div>
      </form>

      <div className={`lg:col-span-2 p-5 rounded-2xl border ${dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200'}`}>
        <h3 className="font-bold text-base mb-4">Daftar Agenda Kalender Pendidikan ({events.length})</h3>
        {events.length === 0 ? (
          <p className="text-sm text-slate-500 py-8 text-center">Belum ada agenda kalender pendidikan.</p>
        ) : (
          <div className="space-y-3">
            {events.map((ev) => (
              <div
                key={ev.id}
                className={`p-4 rounded-xl border flex items-center justify-between gap-3 ${
                  dark ? 'border-slate-800 bg-slate-900/40' : 'border-slate-100 bg-slate-50'
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`text-[11px] px-2.5 py-0.5 rounded-full font-bold ${badgeColor[ev.kategori]}`}>
                      {ev.kategori}
                    </span>
                    <span className="text-xs text-slate-500">
                      {ev.tanggalMulai} {ev.tanggalSelesai !== ev.tanggalMulai ? `s.d. ${ev.tanggalSelesai}` : ''}
                    </span>
                  </div>
                  <h4 className="font-bold text-sm mt-1">{ev.judul}</h4>
                  {ev.keterangan && <p className="text-xs text-slate-500 mt-0.5">{ev.keterangan}</p>}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleEdit(ev)}
                    className="p-2 rounded-lg text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/50"
                    title="Edit Agenda"
                  >
                    <Edit3 size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(ev.id)}
                    className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                    title="Hapus"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

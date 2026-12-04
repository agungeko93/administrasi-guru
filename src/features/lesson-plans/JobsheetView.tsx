/** Layar Jobsheet dan Bahan Ajar praktik bengkel TSM. */
import React, { useState } from 'react';
import { Edit3, Plus, Printer, Trash2 } from 'lucide-react';
import type { Jobsheet, Subject, TeacherProfile } from '../../types';
import { todayISO } from '../../utils/date';
import { uid } from '../../utils/id';

export const JobsheetView: React.FC<{
  jobsheets: Jobsheet[];
  subjects: Subject[];
  teacher: TeacherProfile;
  dark: boolean;
  onSave: (j: Jobsheet) => void;
  onDelete: (id: string) => void;
  onOpenPrint: (title: string, content: React.ReactNode) => void;
}> = ({ jobsheets, subjects, dark, onSave, onDelete, onOpenPrint }) => {
  const [editing, setEditing] = useState<Jobsheet | null>(null);

  const kategoriTsm = [
    'K3 dan budaya kerja industri',
    'Peralatan bengkel & Alat ukur',
    'Dasar mesin sepeda motor',
    'Sistem bahan bakar & Injeksi',
    'Sistem pelumasan & pendinginan',
    'Sistem pemindah tenaga',
    'Sistem kelistrikan, pengapian, starter & pengisian',
    'Sistem rem, suspensi, rangka & kemudi',
    'Perawatan berkala & Diagnosis kerusakan',
  ];

  const startNew = () => {
    setEditing({
      id: uid('js'),
      nomorJobsheet: `JS-TSM-${jobsheets.length + 1}`,
      judulPekerjaan: '',
      kategori: kategoriTsm[2],
      subjectId: subjects[0]?.id || '',
      fase: 'F',
      alokasiWaktu: '6 JP (270 Menit)',
      tujuanPraktik: '',
      dasarTeori: '',
      alatBahan: '',
      apd: 'Wearpack, Sepatu Safety, Sarung Tangan',
      keselamatanKerja: '',
      langkahKerja: '',
      tabelPengukuran: '',
      pertanyaanEvaluasi: '',
      driveUrl: '',
      updatedAt: todayISO(),
    });
  };

  const inputCls = `w-full px-3.5 py-2.5 rounded-xl border text-sm ${
    dark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
  }`;

  if (editing) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSave({ ...editing, updatedAt: todayISO() });
          setEditing(null);
        }}
        className={`p-6 rounded-2xl border space-y-4 ${dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200'}`}
      >
        <div className="flex items-center justify-between border-b pb-3 border-slate-200 dark:border-slate-800">
          <h3 className="font-bold text-lg">Editor Jobsheet Praktik Bengkel TSM</h3>
          <button type="button" onClick={() => setEditing(null)} className="text-xs px-3 py-1.5 rounded-lg border">Kembali</button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <input required className={inputCls} placeholder="Nomor Jobsheet" value={editing.nomorJobsheet} onChange={(e) => setEditing({ ...editing, nomorJobsheet: e.target.value })} />
          <input required className={`${inputCls} md:col-span-2`} placeholder="Judul Pekerjaan Praktik" value={editing.judulPekerjaan} onChange={(e) => setEditing({ ...editing, judulPekerjaan: e.target.value })} />
          <select className={inputCls} value={editing.kategori} onChange={(e) => setEditing({ ...editing, kategori: e.target.value })}>
            {kategoriTsm.map((k) => <option key={k} value={k}>{k}</option>)}
          </select>
          <input className={inputCls} placeholder="Alokasi Waktu" value={editing.alokasiWaktu} onChange={(e) => setEditing({ ...editing, alokasiWaktu: e.target.value })} />
          <input className={inputCls} placeholder="APD Wajib" value={editing.apd} onChange={(e) => setEditing({ ...editing, apd: e.target.value })} />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Tujuan Praktik</label>
          <textarea rows={2} className={inputCls} value={editing.tujuanPraktik} onChange={(e) => setEditing({ ...editing, tujuanPraktik: e.target.value })} />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Alat & Bahan (SST, Unit Motor, BPR)</label>
            <textarea rows={3} className={inputCls} value={editing.alatBahan} onChange={(e) => setEditing({ ...editing, alatBahan: e.target.value })} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Langkah Keselamatan Kerja (K3)</label>
            <textarea rows={3} className={inputCls} value={editing.keselamatanKerja} onChange={(e) => setEditing({ ...editing, keselamatanKerja: e.target.value })} />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Langkah Kerja Sesuai SOP BPR</label>
          <textarea rows={4} className={inputCls} value={editing.langkahKerja} onChange={(e) => setEditing({ ...editing, langkahKerja: e.target.value })} />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Format Data Hasil Pengukuran & Standar BPR</label>
          <textarea rows={3} className={inputCls} value={editing.tabelPengukuran} onChange={(e) => setEditing({ ...editing, tabelPengukuran: e.target.value })} />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Tautan Lampiran Google Drive / PDF BPR (Opsional)</label>
          <input className={inputCls} placeholder="https://drive.google.com/..." value={editing.driveUrl} onChange={(e) => setEditing({ ...editing, driveUrl: e.target.value })} />
        </div>
        <div className="flex justify-end gap-3">
          <button type="button" onClick={() => setEditing(null)} className="px-4 py-2.5 rounded-xl border text-sm">Batal</button>
          <button type="submit" className="px-6 py-2.5 rounded-xl bg-[#173B70] text-white font-semibold text-sm">Simpan Jobsheet</button>
        </div>
      </form>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">Template lembar kerja praktik bengkel Teknik Sepeda Motor siap cetak.</p>
        <button onClick={startNew} className="px-4 py-2.5 rounded-xl bg-[#173B70] text-white text-sm font-semibold flex items-center gap-2 min-h-[44px]">
          <Plus size={17} /> Buat Jobsheet Baru
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {jobsheets.map((js) => (
          <div key={js.id} className={`p-5 rounded-2xl border flex flex-col justify-between gap-4 ${dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200'}`}>
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#178C8C]">{js.nomorJobsheet}</span>
                <span className="text-xs text-slate-500">{js.alokasiWaktu}</span>
              </div>
              <h4 className="font-bold text-base mt-1">{js.judulPekerjaan}</h4>
              <p className="text-xs text-slate-500 mt-1">Kategori: {js.kategori}</p>
            </div>
            <div className="flex items-center gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button onClick={() => setEditing(js)} className="px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1">
                <Edit3 size={14} /> Edit
              </button>
              <button
                onClick={() =>
                  onOpenPrint(
                    `JOBSHEET PRAKTIK TSM — ${js.nomorJobsheet}`,
                    <div className="space-y-3 text-xs leading-relaxed">
                      <div className="grid grid-cols-2 border border-slate-800 p-2.5">
                        <p><strong>Judul Pekerjaan:</strong> {js.judulPekerjaan}</p>
                        <p><strong>Alokasi Waktu:</strong> {js.alokasiWaktu}</p>
                        <p><strong>Kategori:</strong> {js.kategori}</p>
                        <p><strong>APD Wajib:</strong> {js.apd}</p>
                      </div>
                      <div className="border border-slate-800 p-2.5 whitespace-pre-line">
                        <p className="font-bold">A. Tujuan Praktik:</p>
                        <p>{js.tujuanPraktik}</p>
                        <p className="font-bold mt-2">B. Alat dan Bahan:</p>
                        <p>{js.alatBahan}</p>
                        <p className="font-bold mt-2">C. Keselamatan Kerja (K3):</p>
                        <p>{js.keselamatanKerja}</p>
                        <p className="font-bold mt-2">D. Langkah Kerja SOP:</p>
                        <p>{js.langkahKerja}</p>
                        <p className="font-bold mt-2">E. Data Hasil Pengukuran:</p>
                        <p className="font-mono bg-slate-50 p-2 border mt-1">{js.tabelPengukuran}</p>
                      </div>
                    </div>
                  )
                }
                className="px-3 py-1.5 rounded-lg bg-[#178C8C] text-white text-xs font-semibold flex items-center gap-1"
              >
                <Printer size={14} /> Cetak Jobsheet
              </button>
              <button onClick={() => onDelete(js.id)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg ml-auto">
                <Trash2 size={15} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

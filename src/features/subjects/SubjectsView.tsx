/** Layar Mata Pelajaran beserta KKM/TKM per tingkat. */
import React, { useState } from 'react';
import { Edit3, Trash2 } from 'lucide-react';
import type { AppSettings, KktpForm, Subject } from '../../types';
import { uid } from '../../utils/id';
import { TINGKAT_LIST, emptyKkForm, kktpPresetFor, kktpToForm, parseKktpForm } from '../../utils/kktp';

export const SubjectsView: React.FC<{
  subjects: Subject[];
  settings: AppSettings;
  dark: boolean;
  onAdd: (s: Subject) => void;
  onUpdate: (s: Subject) => void;
  onDelete: (id: string) => void;
  onApplyPreset: () => void;
}> = ({ subjects, settings, dark, onAdd, onUpdate, onDelete, onApplyPreset }) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [kk, setKk] = useState<KktpForm>(emptyKkForm());
  const [subjectError, setSubjectError] = useState('');
  const [namaMapel, setNamaMapel] = useState('');
  const [fase, setFase] = useState<'E' | 'F'>('E');
  const [tingkat, setTingkat] = useState<'X' | 'XI' | 'XII'>('X');
  const [jumlahJp, setJumlahJp] = useState(108);
  const [keterangan, setKeterangan] = useState('');

  const handleFaseChange = (newFase: 'E' | 'F') => {
    setFase(newFase);
    if (newFase === 'E') {
      setTingkat('X');
    } else if (tingkat === 'X') {
      setTingkat('XI');
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setNamaMapel('');
    setFase('E');
    setTingkat('X');
    setJumlahJp(108);
    setKeterangan('');
    setKk(emptyKkForm());
    setSubjectError('');
  };

  const inputCls = `w-full px-3.5 py-2.5 rounded-xl border text-sm min-h-[44px] ${
    dark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
  }`;
  const presetMatch = kktpPresetFor(namaMapel);
  const presetTargets = subjects.filter((x) => kktpPresetFor(x.namaMapel));

  return (
    <div className="space-y-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!namaMapel.trim()) return;
          const jpNum = Number(jumlahJp);
          if (!Number.isInteger(jpNum) || jpNum < 1 || jpNum > 1000) {
            setSubjectError('Alokasi JP harus bilangan bulat antara 1 dan 1000.');
            return;
          }
          const kkRes = parseKktpForm(kk);
          if (kkRes.error) {
            setSubjectError(kkRes.error);
            return;
          }
          setSubjectError('');
          const payload: Subject = {
            id: editingId || uid('sub'),
            namaMapel,
            kelompok: fase === 'E' ? 'Dasar-Dasar Program Keahlian' : 'Kejuruan - Konsentrasi Keahlian',
            programKeahlian: 'Teknik Otomotif',
            konsentrasiKeahlian: 'Teknik Sepeda Motor',
            fase,
            tingkat,
            jumlahJp: jpNum,
            tahunAjaran: settings.tahunAjaran,
            semester: settings.semester,
            keterangan,
            kktpTingkat: Object.keys(kkRes.data).length ? kkRes.data : undefined,
          };
          if (editingId) {
            onUpdate(payload);
          } else {
            onAdd(payload);
          }
          resetForm();
        }}
        className={`p-5 rounded-2xl border space-y-4 ${
          dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200'
        }`}
      >
        <div className="border-b pb-3 border-slate-200 dark:border-slate-800">
          <h3 className="font-bold text-base">
            {editingId ? 'Edit Mata Pelajaran Kejuruan TSM' : 'Tambah Mata Pelajaran Kejuruan TSM'}
          </h3>
          <p className="text-xs text-slate-500">
            Fase E otomatis dipetakan ke Kelas X (Dasar Program Keahlian), sedangkan Fase F untuk Kelas XI & XII (Konsentrasi Keahlian).
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold mb-1">Nama Mata Pelajaran *</label>
            <input
              required
              className={inputCls}
              placeholder="Contoh: Dasar-Dasar Teknik Otomotif"
              value={namaMapel}
              onChange={(e) => setNamaMapel(e.target.value)}
            />
            <p className="text-[11px] text-slate-400 mt-1">Tulis nama mapel sesuai struktur kurikulum SMK.</p>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Fase Kurikulum *</label>
            <select className={inputCls} value={fase} onChange={(e) => handleFaseChange(e.target.value as 'E' | 'F')}>
              <option value="E">Fase E (Kelas X SMK)</option>
              <option value="F">Fase F (Kelas XI / XII SMK)</option>
            </select>
            <p className="text-[11px] text-slate-400 mt-1">Fase E = Dasar Kejuruan; Fase F = Konsentrasi.</p>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Tingkat Kelas *</label>
            <select className={inputCls} value={tingkat} onChange={(e) => setTingkat(e.target.value as 'X' | 'XI' | 'XII')}>
              {fase === 'E' ? (
                <option value="X">Kelas X</option>
              ) : (
                <>
                  <option value="XI">Kelas XI</option>
                  <option value="XII">Kelas XII</option>
                </>
              )}
            </select>
            <p className="text-[11px] text-slate-400 mt-1">Otomatis menyesuaikan pilihan Fase.</p>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Alokasi Jam Pelajaran (JP) *</label>
            <input
              type="number"
              min={1}
              className={inputCls}
              placeholder="Contoh: 108"
              value={jumlahJp}
              onChange={(e) => setJumlahJp(Number(e.target.value))}
            />
            <p className="text-[11px] text-slate-400 mt-1">Total JP per semester/tahun (1 JP = 45 menit).</p>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold mb-1">Keterangan / Fokus Kompetensi (Opsional)</label>
            <input
              className={inputCls}
              placeholder="Contoh: Praktik bengkel dasar & alat ukur mekanik"
              value={keterangan}
              onChange={(e) => setKeterangan(e.target.value)}
            />
            <p className="text-[11px] text-slate-400 mt-1">Catatan singkat ruang lingkup pembelajaran.</p>
          </div>

          <div className="md:col-span-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold">KKTP / KKM per tingkat (acuan formulir kesepakatan)</p>
                <p className="text-[11px] text-slate-400">
                  KKM = batas nilai ketuntasan terendah; TKM = target di atas KKM. Kosongkan tingkat yang tidak diajarkan.
                </p>
              </div>
              {presetMatch && (
                <button
                  type="button"
                  onClick={() => {
                    setKk(kktpToForm(presetMatch.values));
                    setSubjectError('');
                  }}
                  className="px-3 py-2 rounded-xl border border-[#178C8C] text-[#178C8C] text-xs font-semibold min-h-[36px]"
                >
                  Isi dari formulir KKTP 2026
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {TINGKAT_LIST.map((t) => (
                <div key={t} className={`p-3 rounded-xl border ${dark ? 'border-slate-700' : 'border-slate-200'}`}>
                  <p className="text-xs font-bold mb-2">Kelas {t}</p>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor={`kk-${t}-kkm`} className="block text-[11px] font-semibold mb-1">KKM</label>
                      <input
                        id={`kk-${t}-kkm`}
                        type="number"
                        min={0}
                        max={100}
                        className={inputCls}
                        value={kk[t].kkm}
                        placeholder="-"
                        onChange={(e) => setKk((prev) => ({ ...prev, [t]: { ...prev[t], kkm: e.target.value } }))}
                      />
                    </div>
                    <div>
                      <label htmlFor={`kk-${t}-tkm`} className="block text-[11px] font-semibold mb-1">TKM</label>
                      <input
                        id={`kk-${t}-tkm`}
                        type="number"
                        min={0}
                        max={100}
                        className={inputCls}
                        value={kk[t].tkm}
                        placeholder="-"
                        onChange={(e) => setKk((prev) => ({ ...prev, [t]: { ...prev[t], tkm: e.target.value } }))}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {subjectError && (
            <div className="md:col-span-4 p-3 rounded-xl bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs font-semibold" role="alert">
              {subjectError}
            </div>
          )}

          <div className="md:col-span-4 flex items-end justify-end gap-2">
            <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#173B70] hover:bg-blue-900 text-white font-semibold text-sm min-h-[44px]">
              {editingId ? 'Simpan Perubahan' : '+ Tambah Mata Pelajaran'}
            </button>
            {editingId && (
              <button type="button" onClick={resetForm} className="px-3 py-2.5 rounded-xl border text-xs font-semibold min-h-[44px]">
                Batal
              </button>
            )}
          </div>
        </div>
      </form>

      {presetTargets.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-[#178C8C]/40 bg-[#178C8C]/5 text-xs">
          <span>
            Formulir kesepakatan KKTP/KKM (15 Juni 2026) cocok dengan <strong>{presetTargets.length}</strong> mata pelajaran Anda.
          </span>
          <button type="button" onClick={onApplyPreset} className="px-3 py-2 rounded-xl bg-[#178C8C] text-white font-semibold min-h-[36px]">
            Terapkan acuan KKTP 2026
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {subjects.map((sub) => (
          <div
            key={sub.id}
            className={`p-5 rounded-2xl border flex items-start justify-between gap-4 ${
              dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200'
            }`}
          >
            <div>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#173B70]/10 text-[#173B70] dark:bg-blue-900/50 dark:text-blue-200">
                Fase {sub.fase} • Kelas {sub.tingkat} • {sub.jumlahJp} JP
              </span>
              <h4 className="font-bold text-base mt-2">{sub.namaMapel}</h4>
              <p className="text-xs text-slate-500 mt-1">
                {sub.konsentrasiKeahlian} • T.A. {sub.tahunAjaran} ({sub.semester})
              </p>
              {sub.keterangan && <p className="text-xs text-slate-400 mt-1">{sub.keterangan}</p>}
              {TINGKAT_LIST.some((t) => sub.kktpTingkat?.[t]) && (
                <p className="text-[11px] text-slate-500 mt-1">
                  {TINGKAT_LIST.filter((t) => sub.kktpTingkat?.[t])
                    .map((t) => `Kelas ${t}: KKM ${sub.kktpTingkat?.[t]?.kkm ?? '-'} / TKM ${sub.kktpTingkat?.[t]?.tkm ?? '-'}`)
                    .join('  |  ')}
                </p>
              )}
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setSubjectError('');
                  setKk(kktpToForm(sub.kktpTingkat));
                  setEditingId(sub.id);
                  setNamaMapel(sub.namaMapel);
                  setFase(sub.fase);
                  setTingkat(sub.tingkat);
                  setJumlahJp(sub.jumlahJp);
                  setKeterangan(sub.keterangan || '');
                }}
                className="p-2 text-amber-600 hover:bg-amber-50 rounded-lg"
                title="Edit Mata Pelajaran"
              >
                <Edit3 size={16} />
              </button>
              <button type="button" onClick={() => onDelete(sub.id)} className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg" title="Hapus Mata Pelajaran">
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

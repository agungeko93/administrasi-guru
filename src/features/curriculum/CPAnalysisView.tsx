/** Layar Analisis CP: uraikan CP menjadi pasangan kompetensi dan lingkup materi. */
import React, { useRef, useState } from 'react';
import { AlertTriangle, Edit3, Info, Plus, Trash2 } from 'lucide-react';
import { RichTextEditor, RichTextView, isRichEmpty } from '../../RichTextEditor';
import type { AlurCounts } from '../../components/common/AlurStepper';
import { AlurStepper } from '../../components/common/AlurStepper';
import type { CPAnalysis, LearningObjective, LearningOutcome, PageId, Subject } from '../../types';
import { uid } from '../../utils/id';

export interface DraftRow {
  rid: string; // id tetap per baris: editor teks berformat tidak ikut termuat ulang saat baris lain dihapus
  kompetensi: string; // HTML dari editor teks berformat (atau teks biasa lama)
  kko: string;
  lingkupMateri: string; // HTML dari editor teks berformat (atau teks biasa lama)
  bukti: string;
  praktik: string;
  k3: string;
  showDetail: boolean;
}

export const emptyDraftRow = (): DraftRow => ({ rid: uid('row'), kompetensi: '', kko: '', lingkupMateri: '', bukti: '', praktik: '', k3: '', showDetail: false });

export const KKO_SUGGESTIONS = [
  'Menerapkan', 'Memeriksa', 'Mengukur', 'Menyetel', 'Mendiagnosis', 'Memperbaiki', 'Merawat',
  'Membongkar', 'Memasang', 'Menganalisis', 'Menjelaskan', 'Mengidentifikasi', 'Membaca',
  'Menggunakan', 'Mengoperasikan', 'Mengevaluasi', 'Merancang', 'Menguji',
];

export const CPAnalysisView: React.FC<{
  analyses: CPAnalysis[];
  cps: LearningOutcome[];
  subjects: Subject[];
  tps: LearningObjective[];
  counts: AlurCounts;
  dark: boolean;
  onNavigate: (p: PageId) => void;
  onAddMany: (list: CPAnalysis[]) => void;
  onUpdate: (a: CPAnalysis) => void;
  onDelete: (id: string) => void;
}> = ({ analyses, cps, subjects, tps, counts, dark, onNavigate, onAddMany, onUpdate, onDelete }) => {
  const [cpId, setCpId] = useState('');
  const [rows, setRows] = useState<DraftRow[]>([emptyDraftRow()]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState('');
  const formRef = useRef<HTMLFormElement>(null);

  const selectedCpId = cps.some((c) => c.id === cpId) ? cpId : cps[0]?.id || '';
  const selectedCp = cps.find((c) => c.id === selectedCpId);
  const subjectName = (id: string) => subjects.find((s) => s.id === id)?.namaMapel || '-';

  const inputCls = `w-full px-3.5 py-2.5 rounded-xl border text-sm min-h-[44px] ${
    dark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
  }`;
  const cardCls = `rounded-2xl border ${dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200'}`;

  const updateRow = (i: number, patch: Partial<DraftRow>) =>
    setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));

  const resetForm = () => {
    setEditingId(null);
    setRows([emptyDraftRow()]);
    setFormError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!selectedCp) {
      setFormError('Pilih Capaian Pembelajaran (CP) yang akan dianalisis.');
      return;
    }
    const filled = rows.filter((r) => !isRichEmpty(r.kompetensi) || !isRichEmpty(r.lingkupMateri));
    if (!filled.length) {
      setFormError('Isi minimal satu baris: kompetensi dan lingkup materi.');
      return;
    }
    if (filled.some((r) => isRichEmpty(r.kompetensi) || isRichEmpty(r.lingkupMateri))) {
      setFormError('Setiap baris harus memiliki Kompetensi dan Lingkup Materi, atau kosongkan barisnya.');
      return;
    }
    const build = (r: DraftRow, id: string): CPAnalysis => ({
      id,
      cpId: selectedCp.id,
      subjectId: selectedCp.subjectId,
      fase: selectedCp.fase,
      elemen: selectedCp.elemen,
      kompetensi: r.kompetensi.trim(),
      lingkupMateri: r.lingkupMateri.trim(),
      kataKerjaOperasional: r.kko.trim(),
      buktiKetercapaian: r.bukti.trim(),
      kebutuhanPraktik: r.praktik.trim(),
      aspekK3: r.k3.trim(),
      keterangan: analyses.find((a) => a.id === editingId)?.keterangan || '',
    });
    if (editingId) {
      onUpdate(build(filled[0], editingId));
    } else {
      onAddMany(filled.map((r) => build(r, uid('an'))));
    }
    resetForm();
  };

  const startEdit = (a: CPAnalysis) => {
    setEditingId(a.id);
    setCpId(a.cpId);
    setRows([
      {
        rid: uid('row'),
        showDetail: !isRichEmpty(a.buktiKetercapaian) || !isRichEmpty(a.kebutuhanPraktik) || !isRichEmpty(a.aspekK3),
        kompetensi: a.kompetensi,
        kko: a.kataKerjaOperasional || '',
        lingkupMateri: a.lingkupMateri,
        bukti: a.buktiKetercapaian || '',
        praktik: a.kebutuhanPraktik || '',
        k3: a.aspekK3 || '',
      },
    ]);
    setFormError('');
    setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0);
  };

  const tpsOf = (analysisId: string) => tps.filter((tp) => tp.analysisIds.includes(analysisId));
  const groups = cps
    .map((cp) => ({ cp, items: analyses.filter((a) => a.cpId === cp.id) }))
    .filter((g) => g.items.length > 0);
  const orphans = analyses.filter((a) => !cps.some((c) => c.id === a.cpId));

  const renderTable = (items: CPAnalysis[]) => (
    <div className="overflow-x-auto">
      <table className="w-full text-sm text-left">
        <thead className={`text-xs uppercase ${dark ? 'bg-slate-900 text-slate-300' : 'bg-slate-100 text-slate-700'}`}>
          <tr>
            <th className="p-3 w-10">No</th>
            <th className="p-3">Kompetensi</th>
            <th className="p-3">KKO</th>
            <th className="p-3">Lingkup Materi</th>
            <th className="p-3">Bukti Ketercapaian</th>
            <th className="p-3">Alat & K3</th>
            <th className="p-3">TP</th>
            <th className="p-3 text-right">Aksi</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
          {items.map((a, idx) => {
            const linked = tpsOf(a.id);
            return (
              <tr key={a.id} className="align-top">
                <td className="p-3 text-slate-500">{idx + 1}</td>
                <td className="p-3 min-w-[200px]"><RichTextView value={a.kompetensi} /></td>
                <td className="p-3 min-w-[120px] text-xs">{a.kataKerjaOperasional || <span className="text-slate-400">-</span>}</td>
                <td className="p-3 min-w-[180px]"><RichTextView value={a.lingkupMateri} /></td>
                <td className="p-3 min-w-[160px] text-xs">
                  <RichTextView value={a.buktiKetercapaian || ''} empty={<span className="text-slate-400">-</span>} />
                </td>
                <td className="p-3 min-w-[160px] text-xs">
                  <div>
                    <p className="font-bold">Alat:</p>
                    <RichTextView value={a.kebutuhanPraktik || ''} empty={<span>-</span>} />
                  </div>
                  <div className="text-amber-600 mt-1">
                    <p className="font-bold">K3:</p>
                    <RichTextView value={a.aspekK3 || ''} empty={<span>-</span>} />
                  </div>
                </td>
                <td className="p-3 min-w-[110px] text-xs">
                  {linked.length ? (
                    <div className="flex flex-wrap gap-1">
                      {linked.map((tp) => (
                        <span key={tp.id} className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-bold">
                          {tp.kodeTp}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 font-semibold">Belum ada TP</span>
                  )}
                </td>
                <td className="p-3 text-right">
                  <div className="inline-flex items-center gap-1">
                    <button type="button" onClick={() => startEdit(a)} className="p-2 text-amber-600 hover:bg-amber-50 rounded-lg" title="Edit baris analisis">
                      <Edit3 size={15} />
                    </button>
                    <button type="button" onClick={() => onDelete(a.id)} className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg" title="Hapus baris analisis">
                      <Trash2 size={15} />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="space-y-6">
      <AlurStepper current="analisis_cp" counts={counts} dark={dark} onNavigate={onNavigate} />

      <div className="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-xs flex items-start gap-3">
        <Info size={18} className="text-[#173B70] dark:text-blue-300 shrink-0 mt-0.5" />
        <p>
          Baca CP secara utuh, lalu <strong>pisahkan</strong> menjadi pasangan <strong>kompetensi</strong> (kemampuan/kata kerja)
          dan <strong>lingkup materi</strong> (konten atau konsep utama). Satu CP biasanya menghasilkan beberapa baris.
          Hasilnya menjadi bahan merumuskan Tujuan Pembelajaran (TP) pada langkah berikutnya.
        </p>
      </div>

      {cps.length === 0 ? (
        <div className={`${cardCls} p-6 text-sm`}>
          <p className="font-semibold">Belum ada Capaian Pembelajaran.</p>
          <p className="text-xs text-slate-500 mt-1">Masukkan teks CP terlebih dahulu pada langkah 1.</p>
          <button type="button" onClick={() => onNavigate('cp')} className="mt-3 px-4 py-2.5 rounded-xl bg-[#173B70] text-white text-xs font-semibold min-h-[44px]">
            Buka halaman CP
          </button>
        </div>
      ) : (
        <form ref={formRef} onSubmit={handleSubmit} className={`${cardCls} p-5 space-y-4`}>
          <h3 className="font-bold text-base">{editingId ? 'Edit Baris Analisis CP' : 'Lembar Analisis Capaian Pembelajaran'}</h3>

          <div>
            <label className="block text-xs font-semibold mb-1">Pilih Elemen CP yang Dianalisis *</label>
            <select
              className={inputCls}
              value={selectedCpId}
              onChange={(e) => setCpId(e.target.value)}
              disabled={!!editingId}
            >
              {cps.map((c) => (
                <option key={c.id} value={c.id}>
                  {subjectName(c.subjectId)} — {c.elemen} (Fase {c.fase})
                </option>
              ))}
            </select>
          </div>

          {selectedCp && (
            <div className={`p-4 rounded-xl border text-sm ${dark ? 'bg-slate-900/60 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
              <p className="text-[11px] font-bold uppercase tracking-wide text-[#178C8C] mb-1">
                Teks Capaian Pembelajaran — Fase {selectedCp.fase}
              </p>
              <p className="leading-relaxed">{selectedCp.deskripsiCp}</p>
              <p className="text-[11px] text-slate-500 mt-2">
                Sumber: {selectedCp.sumberDokumen} ({selectedCp.tahunDokumen})
              </p>
            </div>
          )}

          <datalist id="kko-suggestions">
            {KKO_SUGGESTIONS.map((k) => (
              <option key={k} value={k} />
            ))}
          </datalist>

          <div className="space-y-3">
            {rows.map((r, i) => (
              <div key={r.rid} className={`p-3.5 rounded-xl border space-y-3 ${dark ? 'border-slate-700' : 'border-slate-200'}`}>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500">Baris {i + 1}</span>
                  {!editingId && rows.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setRows((prev) => prev.filter((x) => x.rid !== r.rid))}
                      className="text-xs text-rose-600 font-semibold flex items-center gap-1 min-h-[32px]"
                    >
                      <Trash2 size={13} /> Hapus baris
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="md:col-span-1">
                    <span className="block text-[11px] font-semibold mb-1">Kompetensi (kemampuan yang diminta CP) *</span>
                    <RichTextEditor
                      ariaLabel={`Kompetensi baris ${i + 1}`}
                      dark={dark}
                      minHeight={110}
                      value={r.kompetensi}
                      onChange={(html) => updateRow(i, { kompetensi: html })}
                      placeholder="mis. Mendiagnosis gangguan mekanisme katup"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Kata Kerja Operasional (KKO)</label>
                    <input className={inputCls} list="kko-suggestions" value={r.kko} onChange={(e) => updateRow(i, { kko: e.target.value })} placeholder="mis. Mendiagnosis" />
                  </div>
                  <div>
                    <span className="block text-[11px] font-semibold mb-1">Lingkup Materi (konten/konsep) *</span>
                    <RichTextEditor
                      ariaLabel={`Lingkup materi baris ${i + 1}`}
                      dark={dark}
                      minHeight={110}
                      value={r.lingkupMateri}
                      onChange={(html) => updateRow(i, { lingkupMateri: html })}
                      placeholder="mis. Celah katup, kompresi silinder"
                    />
                  </div>
                </div>
                <details
                  open={r.showDetail}
                  onToggle={(e) => {
                    const isOpen = (e.currentTarget as HTMLDetailsElement).open;
                    if (isOpen !== r.showDetail) updateRow(i, { showDetail: isOpen });
                  }}
                >
                  <summary className="text-xs font-semibold text-[#178C8C] cursor-pointer select-none min-h-[32px] flex items-center">
                    Detail tambahan (opsional): bukti ketercapaian, alat praktik, K3LH
                  </summary>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-2">
                    <div>
                      <span className="block text-[11px] font-semibold mb-1">Bukti ketercapaian</span>
                      <RichTextEditor
                        ariaLabel={`Bukti ketercapaian baris ${i + 1}`}
                        dark={dark}
                        minHeight={110}
                        value={r.bukti}
                        onChange={(html) => updateRow(i, { bukti: html })}
                        placeholder="Indikator / bukti ketercapaian"
                      />
                    </div>
                    <div>
                      <span className="block text-[11px] font-semibold mb-1">Unit / alat praktik</span>
                      <RichTextEditor
                        ariaLabel={`Unit atau alat praktik baris ${i + 1}`}
                        dark={dark}
                        minHeight={110}
                        value={r.praktik}
                        onChange={(html) => updateRow(i, { praktik: html })}
                        placeholder="Unit / alat praktik bengkel"
                      />
                    </div>
                    <div>
                      <span className="block text-[11px] font-semibold mb-1">Aspek K3LH</span>
                      <RichTextEditor
                        ariaLabel={`Aspek K3LH baris ${i + 1}`}
                        dark={dark}
                        minHeight={110}
                        value={r.k3}
                        onChange={(html) => updateRow(i, { k3: html })}
                        placeholder="Aspek keselamatan kerja (K3LH)"
                      />
                    </div>
                  </div>
                </details>
              </div>
            ))}
          </div>

          {formError && (
            <div className="p-3 rounded-xl bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-2" role="alert">
              <AlertTriangle size={15} className="shrink-0" /> {formError}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            {!editingId && (
              <button
                type="button"
                onClick={() => setRows((prev) => [...prev, emptyDraftRow()])}
                className="px-4 py-2.5 rounded-xl border border-[#178C8C] text-[#178C8C] text-sm font-semibold min-h-[44px] flex items-center gap-1.5"
              >
                <Plus size={15} /> Tambah baris
              </button>
            )}
            <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#173B70] text-white font-semibold text-sm min-h-[44px]">
              {editingId ? 'Simpan Perubahan' : rows.length > 1 ? `Simpan ${rows.length} Baris Analisis` : 'Simpan Hasil Analisis'}
            </button>
            {editingId && (
              <button type="button" onClick={resetForm} className="px-4 py-2.5 rounded-xl border text-sm font-semibold min-h-[44px]">
                Batal
              </button>
            )}
          </div>
        </form>
      )}

      {analyses.length === 0 ? (
        <div className={`${cardCls} p-6 text-sm text-slate-500`}>
          Belum ada hasil analisis. Pilih CP di atas, lalu uraikan kompetensi dan lingkup materinya.
        </div>
      ) : (
        <div className="space-y-4">
          {groups.map(({ cp, items }) => {
            const covered = items.filter((a) => tpsOf(a.id).length > 0).length;
            return (
              <section key={cp.id} className={`${cardCls} overflow-hidden`}>
                <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-sm truncate">{subjectName(cp.subjectId)}</p>
                    <p className="text-xs text-slate-500 truncate">Elemen: {cp.elemen} • Fase {cp.fase}</p>
                  </div>
                  <span
                    className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                      covered === items.length ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    Sudah dipetakan ke TP: {covered}/{items.length}
                  </span>
                </div>
                {renderTable(items)}
              </section>
            );
          })}
          {orphans.length > 0 && (
            <section className={`${cardCls} overflow-hidden`}>
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 text-sm font-bold">
                Analisis tanpa CP (CP sumber sudah dihapus)
              </div>
              {renderTable(orphans)}
            </section>
          )}
          <div className="flex justify-end">
            <button type="button" onClick={() => onNavigate('tp')} className="px-5 py-2.5 rounded-xl bg-[#178C8C] text-white text-sm font-semibold min-h-[44px]">
              Lanjut: Rumuskan Tujuan Pembelajaran →
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

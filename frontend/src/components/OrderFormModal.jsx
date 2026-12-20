import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Sparkles,
  Loader2,
  AlertCircle,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { api, formatRupiah } from '../lib/api';
import { AlergenBadges, KategoriBadge } from './Badges';
import { modalBackdropVariants, modalPanelVariants, transitions } from '../lib/motion';

export function OrderFormModal({ open, onClose, onSaved }) {
  const [activeMenus, setActiveMenus] = useState([]);
  const [loadingMenus, setLoadingMenus] = useState(false);

  // Bagian AI Rekomendasi Menu Aman Alergi
  const [ceritaAcara, setCeritaAcara] = useState('');
  const [alergenText, setAlergenText] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState(null);
  const [aiError, setAiError] = useState('');

  // Form pesanan
  const [form, setForm] = useState({
    menu_id: '',
    nama_pemesan: '',
    no_hp: '',
    tanggal_acara: '',
    jumlah_porsi: '20',
    alamat_antar: '',
    catatan_acara: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const errorRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setCeritaAcara('');
    setAlergenText('');
    setAiResult(null);
    setAiError('');
    setFormError('');
    setFieldErrors({});
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    setForm({
      menu_id: '',
      nama_pemesan: '',
      no_hp: '',
      tanggal_acara: tomorrow,
      jumlah_porsi: '20',
      alamat_antar: '',
      catatan_acara: '',
    });

    setLoadingMenus(true);
    api
      .listMenu({ aktif: 1 })
      .then((res) => setActiveMenus(res.data || []))
      .catch(() => setActiveMenus([]))
      .finally(() => setLoadingMenus(false));
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, submitting, onClose]);

  const selectedMenu = activeMenus.find((m) => String(m.id) === String(form.menu_id));
  const estTotal = selectedMenu ? selectedMenu.harga_per_porsi * Math.max(0, Number(form.jumlah_porsi || 0)) : 0;

  async function handleAskAi() {
    if (ceritaAcara.trim().length < 5) {
      setAiError('Tulis cerita acara pelanggan minimal 5 karakter sebelum meminta saran AI.');
      return;
    }
    setAiLoading(true);
    setAiError('');
    setAiResult(null);
    try {
      const res = await api.rekomendasiMenuAi({
        cerita_acara: ceritaAcara.trim(),
        alergen_dihindari: alergenText.trim(),
      });
      setAiResult(res.data);
      if (!form.catatan_acara.trim()) {
        setForm((prev) => ({ ...prev, catatan_acara: ceritaAcara.trim().slice(0, 480) }));
      }
    } catch (err) {
      setAiError(
        err.message ||
          'Layanan AI gagal dihubungi. Pesanan tetap dapat dicatat dengan memilih menu aktif secara manual.'
      );
    } finally {
      setAiLoading(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const errs = {};
    if (!form.menu_id) errs.menu_id = 'Pilih salah satu menu aktif.';
    if (!form.nama_pemesan.trim()) errs.nama_pemesan = 'Nama pemesan wajib diisi.';
    if (form.no_hp.replace(/[^0-9]/g, '').length < 8) errs.no_hp = 'Nomor HP minimal 8 digit.';
    if (!form.tanggal_acara) errs.tanggal_acara = 'Tanggal acara wajib diisi.';
    if (Number(form.jumlah_porsi) < 1) errs.jumlah_porsi = 'Jumlah porsi minimal 1.';
    if (form.alamat_antar.trim().length < 5) errs.alamat_antar = 'Alamat antar wajib diisi lengkap.';

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setFormError('Data pesanan belum lengkap. Periksa kolom yang ditandai.');
      requestAnimationFrame(() => errorRef.current?.focus());
      return;
    }

    setSubmitting(true);
    setFormError('');
    setFieldErrors({});
    try {
      await api.createPesanan({
        menu_id: Number(form.menu_id),
        nama_pemesan: form.nama_pemesan.trim(),
        no_hp: form.no_hp.trim(),
        tanggal_acara: form.tanggal_acara,
        jumlah_porsi: Number(form.jumlah_porsi),
        alamat_antar: form.alamat_antar.trim(),
        catatan_acara: form.catatan_acara.trim(),
      });
      onSaved();
    } catch (err) {
      setFormError(err.message || 'Gagal menyimpan pesanan.');
      if (err.fields) setFieldErrors(err.fields);
      requestAnimationFrame(() => errorRef.current?.focus());
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-order-title"
        >
          <motion.div
            variants={modalBackdropVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={() => !submitting && onClose()}
            className="fixed inset-0 bg-[#1C1917]/45 backdrop-blur-[1px]"
          />

          <motion.div
            variants={modalPanelVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="relative z-10 flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#E7DDD0] bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#E7DDD0] px-6 py-4">
              <div>
                <h2 id="modal-order-title" className="font-display text-xl font-bold text-[#1C1917]">
                  Catat Pesanan Katering Baru
                </h2>
                <p className="text-xs text-[#57534E]">
                  Minta saran menu aktif bebas alergi dari AI atau pilih menu secara manual.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                aria-label="Tutup formulir pesanan"
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-[#E7DDD0] text-[#57534E] hover:bg-[#FAF6F0]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmit} noValidate className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
              {formError && (
                <div
                  ref={errorRef}
                  role="alert"
                  tabIndex={-1}
                  className="flex items-start gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-sm text-[#991B1B]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Bagian 1: Asisten AI Rekomendasi Menu Aman Alergi */}
              <div className="rounded-2xl border border-[#FDE68A] bg-[#FFFDF7] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#92400E]">
                    1. Bantuan AI Rekomendasi Menu (Opsional)
                  </span>
                  <motion.button
                    type="button"
                    disabled={aiLoading}
                    whileTap={aiLoading ? undefined : { scale: 0.97 }}
                    onClick={handleAskAi}
                    className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#B45309] px-3.5 text-xs font-semibold text-white hover:bg-[#92400E] disabled:opacity-60"
                  >
                    {aiLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                    <span>{aiLoading ? 'Mencari saran AI...' : 'Minta Saran Menu (AI)'}</span>
                  </motion.button>
                </div>

                <div>
                  <label htmlFor="ai-cerita" className="block text-xs font-semibold text-[#57534E]">
                    Cerita acara pelanggan (jenis acara, jumlah orang, pantangan alergi)
                  </label>
                  <textarea
                    id="ai-cerita"
                    rows={2}
                    value={ceritaAcara}
                    onChange={(e) => setCeritaAcara(e.target.value)}
                    placeholder="Contoh: Acara arisan ibu-ibu 20 orang, ada yang alergi udang, enaknya menu apa?"
                    className="mt-1 w-full rounded-xl border border-[#E7DDD0] bg-white p-2.5 text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="ai-alergen" className="block text-xs font-semibold text-[#57534E]">
                    Alergen tambahan yang harus dihindari (opsional, pisahkan koma)
                  </label>
                  <input
                    id="ai-alergen"
                    type="text"
                    value={alergenText}
                    onChange={(e) => setAlergenText(e.target.value)}
                    placeholder="mis. udang, kacang, telur, susu"
                    className="mt-1 min-h-[40px] w-full rounded-xl border border-[#E7DDD0] bg-white px-3 text-sm"
                  />
                </div>

                <AnimatePresence mode="wait">
                  {aiError && (
                    <motion.div
                      key="ai-err"
                      role="alert"
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="flex items-start gap-2 rounded-xl border border-[#FED7AA] bg-[#FFF7ED] p-3 text-xs text-[#9A3412]"
                    >
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <div>
                        <p className="font-semibold">{aiError}</p>
                        <p className="mt-0.5">Pesanan tetap bisa dilanjutkan dengan memilih menu aktif secara manual di bawah.</p>
                      </div>
                    </motion.div>
                  )}

                  {aiResult && (
                    <motion.div
                      key="ai-ok"
                      role="status"
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="space-y-2.5 rounded-xl border border-[#BBF7D0] bg-emerald-50/70 p-3.5"
                    >
                      <div className="flex items-start gap-2 text-xs text-emerald-900">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                        <div>
                          <p className="font-semibold">{aiResult.peringatan_petugas}</p>
                          {aiResult.alergen_terdeteksi?.length > 0 && (
                            <p className="mt-0.5 text-[#991B1B] font-semibold">
                              Alergen disaring keluar: {aiResult.alergen_terdeteksi.join(', ')}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-2">
                        {aiResult.rekomendasi.map((rec) => {
                          const picked = String(form.menu_id) === String(rec.menu_id);
                          return (
                            <button
                              key={rec.menu_id}
                              type="button"
                              onClick={() => setForm((prev) => ({ ...prev, menu_id: String(rec.menu_id) }))}
                              className={`flex w-full cursor-pointer items-start justify-between gap-3 rounded-xl border p-3 text-left transition-colors ${
                                picked
                                  ? 'border-[#B45309] bg-[#FFFBEB] ring-1 ring-[#B45309]'
                                  : 'border-[#E7DDD0] bg-white hover:border-[#B45309]'
                              }`}
                            >
                              <div>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-sm font-bold text-[#1C1917]">{rec.nama_menu}</span>
                                  <KategoriBadge kategori={rec.kategori} />
                                </div>
                                <p className="mt-0.5 text-xs text-[#57534E]">{rec.alasan}</p>
                              </div>
                              <span className="shrink-0 text-xs font-bold text-[#92400E] tabular-nums">
                                {formatRupiah(rec.harga_per_porsi)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Bagian 2: Pilihan Menu Final (Bisa diubah petugas) & Detail Pesanan */}
              <div className="space-y-4">
                <p className="text-sm font-bold text-[#1C1917]">
                  2. Pilihan Menu Final &amp; Detail Pesanan
                </p>

                <div>
                  <label htmlFor="ord-menu" className="block text-xs font-semibold text-[#292524]">
                    Pilih menu aktif (petugas bebas mengubah pilihan &amp; wajib cek alergen)
                  </label>
                  <select
                    id="ord-menu"
                    value={form.menu_id}
                    onChange={(e) => setForm({ ...form, menu_id: e.target.value })}
                    disabled={loadingMenus}
                    className={`mt-1 min-h-[44px] w-full rounded-xl border bg-white px-3.5 text-sm ${
                      fieldErrors.menu_id ? 'border-[#DC2626]' : 'border-[#D6CBC0]'
                    }`}
                  >
                    <option value="">-- Pilih menu aktif --</option>
                    {activeMenus.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nama_menu} — {formatRupiah(m.harga_per_porsi)}/porsi
                        {m.alergen ? ` [Alergen: ${m.alergen}]` : ' [Bebas alergen umum]'}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.menu_id && <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.menu_id}</p>}

                  {selectedMenu && (
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E7DDD0] bg-[#FAF6F0] px-3.5 py-2.5 text-xs">
                      <AlergenBadges alergenList={selectedMenu.alergen_list} />
                      <span className="font-bold text-[#92400E] tabular-nums">
                        Estimasi total: {formatRupiah(estTotal)}
                      </span>
                    </div>
                  )}
                  {selectedMenu?.alergen_list?.length > 0 && (
                    <p className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#991B1B]">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      Periksa ulang dengan pemesan: menu ini mengandung {selectedMenu.alergen_list.join(', ')}.
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="ord-nama" className="block text-xs font-semibold text-[#292524]">Nama pemesan</label>
                    <input
                      id="ord-nama"
                      type="text"
                      value={form.nama_pemesan}
                      onChange={(e) => setForm({ ...form, nama_pemesan: e.target.value })}
                      placeholder="contoh: Ibu Ratna"
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-[#D6CBC0] px-3.5 text-sm"
                    />
                    {fieldErrors.nama_pemesan && <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.nama_pemesan}</p>}
                  </div>
                  <div>
                    <label htmlFor="ord-hp" className="block text-xs font-semibold text-[#292524]">Nomor HP pemesan</label>
                    <input
                      id="ord-hp"
                      type="tel"
                      value={form.no_hp}
                      onChange={(e) => setForm({ ...form, no_hp: e.target.value })}
                      placeholder="0812xxxxxxxx"
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-[#D6CBC0] px-3.5 text-sm tabular-nums"
                    />
                    {fieldErrors.no_hp && <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.no_hp}</p>}
                  </div>
                  <div>
                    <label htmlFor="ord-tgl" className="block text-xs font-semibold text-[#292524]">Tanggal acara</label>
                    <input
                      id="ord-tgl"
                      type="date"
                      value={form.tanggal_acara}
                      onChange={(e) => setForm({ ...form, tanggal_acara: e.target.value })}
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-[#D6CBC0] px-3.5 text-sm tabular-nums"
                    />
                    {fieldErrors.tanggal_acara && <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.tanggal_acara}</p>}
                  </div>
                  <div>
                    <label htmlFor="ord-porsi" className="block text-xs font-semibold text-[#292524]">Jumlah porsi</label>
                    <input
                      id="ord-porsi"
                      type="number"
                      min="1"
                      value={form.jumlah_porsi}
                      onChange={(e) => setForm({ ...form, jumlah_porsi: e.target.value })}
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-[#D6CBC0] px-3.5 text-sm tabular-nums"
                    />
                    {fieldErrors.jumlah_porsi && <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.jumlah_porsi}</p>}
                  </div>
                </div>

                <div>
                  <label htmlFor="ord-alamat" className="block text-xs font-semibold text-[#292524]">Alamat antar lengkap</label>
                  <textarea
                    id="ord-alamat"
                    rows={2}
                    value={form.alamat_antar}
                    onChange={(e) => setForm({ ...form, alamat_antar: e.target.value })}
                    placeholder="Tulis alamat lengkap beserta patokan agar pengantaran tidak salah rumah"
                    className="mt-1 w-full rounded-xl border border-[#D6CBC0] p-3 text-sm"
                  />
                  {fieldErrors.alamat_antar && <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.alamat_antar}</p>}
                </div>

                <div>
                  <label htmlFor="ord-catatan" className="block text-xs font-semibold text-[#292524]">Catatan acara / alergi (opsional)</label>
                  <input
                    id="ord-catatan"
                    type="text"
                    value={form.catatan_acara}
                    onChange={(e) => setForm({ ...form, catatan_acara: e.target.value })}
                    placeholder="contoh: Antar pukul 10.00, tanpa sambal kacang"
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-[#D6CBC0] px-3.5 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 border-t border-[#E7DDD0] pt-4">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={onClose}
                  className="min-h-[44px] cursor-pointer rounded-xl border border-[#D6CBC0] bg-white px-4 text-sm font-semibold text-[#44403C]"
                >
                  Batal
                </button>
                <motion.button
                  type="submit"
                  disabled={submitting}
                  whileTap={{ scale: 0.98 }}
                  className="min-h-[44px] cursor-pointer rounded-xl bg-[#B45309] px-5 text-sm font-semibold text-white hover:bg-[#92400E] disabled:opacity-60"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan ke Daftar Dapur'}
                </motion.button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

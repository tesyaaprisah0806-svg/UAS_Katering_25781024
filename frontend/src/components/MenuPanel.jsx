import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Power, PowerOff, AlertCircle } from 'lucide-react';
import { api, formatRupiah } from '../lib/api';
import { KategoriBadge, AlergenBadges } from './Badges';
import { transitions } from '../lib/motion';

export function MenuPanel({ onMenuChanged }) {
  const [menus, setMenus] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    nama_menu: '',
    kategori: 'nasi_kotak',
    harga_per_porsi: '',
    alergen: '',
  });
  const [saving, setSaving] = useState(false);
  const [formErr, setFormErr] = useState('');
  const [fieldErrs, setFieldErrs] = useState({});

  async function loadMenus() {
    setLoading(true);
    setError('');
    try {
      const res = await api.listMenu();
      setMenus(res.data || []);
    } catch (err) {
      setError(err.message || 'Gagal memuat daftar menu.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMenus();
  }, []);

  async function handleCreate(e) {
    e.preventDefault();
    setSaving(true);
    setFormErr('');
    setFieldErrs({});
    try {
      await api.createMenu({
        nama_menu: form.nama_menu,
        kategori: form.kategori,
        harga_per_porsi: Number(form.harga_per_porsi),
        alergen: form.alergen,
      });
      setForm({ nama_menu: '', kategori: 'nasi_kotak', harga_per_porsi: '', alergen: '' });
      setShowAdd(false);
      await loadMenus();
      onMenuChanged?.('Menu baru berhasil ditambahkan.');
    } catch (err) {
      setFormErr(err.message || 'Gagal menambah menu.');
      if (err.fields) setFieldErrs(err.fields);
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(menu) {
    setBusyId(menu.id);
    try {
      const next = menu.aktif !== 1;
      await api.toggleMenuAktif(menu.id, next);
      await loadMenus();
      onMenuChanged?.(
        next
          ? `Menu "${menu.nama_menu}" diaktifkan kembali.`
          : `Menu "${menu.nama_menu}" dinonaktifkan (pesanan lama tetap terbaca).`
      );
    } catch (err) {
      setError(err.message || 'Gagal mengubah status menu.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section aria-labelledby="menu-heading" className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-[#E7DDD0] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="menu-heading" className="font-display text-2xl font-bold text-[#1C1917]">
            Daftar Menu &amp; Alergen
          </h2>
          <p className="mt-1 text-sm text-[#57534E]">
            Menu yang tidak lagi dijual <strong>dinonaktifkan</strong> (tidak dihapus) agar catatan pesanan lama tetap terbaca utuh.
          </p>
        </div>

        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-[#B45309] bg-white px-4 text-sm font-semibold text-[#B45309] hover:bg-[#FFFBEB]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{showAdd ? 'Tutup Form Menu' : 'Tambah Menu Baru'}</span>
        </motion.button>
      </div>

      <AnimatePresence initial={false}>
        {showAdd && (
          <motion.form
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={transitions.spring}
            onSubmit={handleCreate}
            noValidate
            className="rounded-2xl border border-[#D6CBC0] bg-white p-5 sm:p-6 space-y-4"
          >
            <h3 className="font-display text-lg font-bold text-[#1C1917]">Tambah Menu Katering</h3>
            {formErr && (
              <div role="alert" className="flex items-start gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-sm text-[#991B1B]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{formErr}</span>
              </div>
            )}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="m-nama" className="block text-xs font-semibold text-[#292524]">Nama menu</label>
                <input
                  id="m-nama"
                  type="text"
                  value={form.nama_menu}
                  onChange={(e) => setForm({ ...form, nama_menu: e.target.value })}
                  placeholder="mis. Nasi Kotak Ayam Kremes"
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[#D6CBC0] px-3.5 text-sm"
                />
                {fieldErrs.nama_menu && <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrs.nama_menu}</p>}
              </div>
              <div>
                <label htmlFor="m-kat" className="block text-xs font-semibold text-[#292524]">Kategori</label>
                <select
                  id="m-kat"
                  value={form.kategori}
                  onChange={(e) => setForm({ ...form, kategori: e.target.value })}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[#D6CBC0] bg-white px-3.5 text-sm"
                >
                  <option value="nasi_kotak">Nasi Kotak</option>
                  <option value="prasmanan">Prasmanan</option>
                  <option value="kue">Kue</option>
                </select>
              </div>
              <div>
                <label htmlFor="m-harga" className="block text-xs font-semibold text-[#292524]">Harga per porsi (Rp)</label>
                <input
                  id="m-harga"
                  type="number"
                  min="1000"
                  step="500"
                  value={form.harga_per_porsi}
                  onChange={(e) => setForm({ ...form, harga_per_porsi: e.target.value })}
                  placeholder="contoh: 30000"
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[#D6CBC0] px-3.5 text-sm tabular-nums"
                />
                {fieldErrs.harga_per_porsi && <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrs.harga_per_porsi}</p>}
              </div>
              <div>
                <label htmlFor="m-alergen" className="block text-xs font-semibold text-[#292524]">
                  Bahan pemicu alergi (pisahkan koma, kosongkan jika aman)
                </label>
                <input
                  id="m-alergen"
                  type="text"
                  value={form.alergen}
                  onChange={(e) => setForm({ ...form, alergen: e.target.value })}
                  placeholder="contoh: kacang, udang, telur, susu"
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[#D6CBC0] px-3.5 text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="min-h-[42px] cursor-pointer rounded-xl px-4 text-sm font-semibold text-[#57534E]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[42px] cursor-pointer rounded-xl bg-[#B45309] px-5 text-sm font-semibold text-white hover:bg-[#92400E] disabled:opacity-60"
              >
                {saving ? 'Menyimpan...' : 'Simpan Menu'}
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {error && (
        <div role="alert" className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#991B1B]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-2.5">
          {[1, 2, 3].map((n) => <div key={n} className="h-20 animate-pulse rounded-2xl bg-white border border-[#E7DDD0]" />)}
        </div>
      ) : (
        <ul className="divide-y divide-[#EFE7DC] overflow-hidden rounded-2xl border border-[#E7DDD0] bg-white">
          {menus.map((m, idx) => {
            const aktif = m.aktif === 1;
            return (
              <motion.li
                key={m.id}
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.1 }}
                transition={{ ...transitions.spring, delay: Math.min(idx * 0.03, 0.16) }}
                className={`flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 ${
                  aktif ? 'bg-white' : 'bg-stone-50/80'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`font-display text-base font-bold ${aktif ? 'text-[#1C1917]' : 'text-[#78716C] line-through'}`}>
                      {m.nama_menu}
                    </span>
                    <KategoriBadge kategori={m.kategori} />
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold border ${
                        aktif
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-stone-200 text-stone-700 border-stone-300'
                      }`}
                    >
                      {aktif ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#57534E]">
                    <span className="font-bold text-[#92400E] tabular-nums">
                      {formatRupiah(m.harga_per_porsi)} / porsi
                    </span>
                    <AlergenBadges alergenList={m.alergen_list} />
                    <span className="tabular-nums">{m.total_dipesan} kali dipesan</span>
                  </div>
                </div>

                <motion.button
                  type="button"
                  disabled={busyId === m.id}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => handleToggle(m)}
                  className={`inline-flex min-h-[42px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                    aktif
                      ? 'border-[#D6CBC0] bg-white text-[#57534E] hover:border-[#B91C1C] hover:text-[#B91C1C] hover:bg-[#FEF2F2]'
                      : 'border-[#15803D] bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                  }`}
                >
                  {aktif ? (
                    <>
                      <PowerOff className="h-4 w-4" aria-hidden="true" />
                      <span>Nonaktifkan</span>
                    </>
                  ) : (
                    <>
                      <Power className="h-4 w-4" aria-hidden="true" />
                      <span>Aktifkan Lagi</span>
                    </>
                  )}
                </motion.button>
              </motion.li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

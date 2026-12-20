import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Search, Calendar, Phone, MapPin } from 'lucide-react';
import { api, formatRupiah, formatTanggal } from '../lib/api';
import { OrderStatusBadge, KategoriBadge } from './Badges';
import { transitions } from '../lib/motion';

export function HistoryPanel({ initialQuery = '' }) {
  const [query, setQuery] = useState(initialQuery);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      setError('');
      api
        .listRiwayat(query)
        .then((res) => {
          if (active) setRows(res.data || []);
        })
        .catch((err) => {
          if (active) setError(err.message || 'Gagal memuat riwayat pesanan.');
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 180);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

  return (
    <section aria-labelledby="riwayat-heading" className="space-y-6">
      <div className="border-b border-[#E7DDD0] pb-5">
        <h2 id="riwayat-heading" className="font-display text-2xl font-bold text-[#1C1917]">
          Riwayat Pemesan
        </h2>
        <p className="mt-1 text-sm text-[#57534E]">
          Cari lewat <strong>nomor HP</strong> atau nama pemesan untuk melihat pesanan terdahulu (termasuk menu nonaktif serta status <em>dikirim</em> dan <em>batal</em>).
        </p>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-xl">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Cari riwayat pesanan berdasarkan nomor HP atau nama pemesan"
            placeholder="Ketik nomor HP pemesan (mis. 081270001111) atau nama..."
            className="min-h-[46px] w-full rounded-xl border border-[#D6CBC0] bg-white pl-10 pr-4 text-sm text-[#1C1917]"
          />
        </div>
        <p className="text-xs font-medium text-[#57534E] tabular-nums">
          Ditemukan {rows.length} catatan pesanan
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#991B1B]">
          {error}
        </div>
      )}

      {loading && rows.length === 0 ? (
        <div className="space-y-2.5">
          {[1, 2, 3].map((n) => <div key={n} className="h-24 animate-pulse rounded-2xl bg-white border border-[#E7DDD0]" />)}
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D6CBC0] bg-white p-10 text-center text-sm text-[#57534E]">
          Tidak ada riwayat pesanan yang cocok dengan pencarian tersebut.
        </div>
      ) : (
        <ul className="divide-y divide-[#EFE7DC] overflow-hidden rounded-2xl border border-[#E7DDD0] bg-white">
          {rows.map((item, idx) => (
            <motion.li
              key={item.id}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{ ...transitions.spring, delay: Math.min(idx * 0.03, 0.16) }}
              className="px-4 py-4 sm:px-6 space-y-1.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#92400E] tabular-nums">
                    <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                    {formatTanggal(item.tanggal_acara)}
                  </span>
                  <OrderStatusBadge status={item.status} />
                  <KategoriBadge kategori={item.kategori} />
                  {item.menu_aktif === 0 && (
                    <span className="rounded-full bg-stone-200 px-2 py-0.5 text-[11px] font-semibold text-stone-700">
                      Menu nonaktif
                    </span>
                  )}
                </div>
                <span className="text-sm font-bold text-[#1C1917] tabular-nums">
                  {formatRupiah(item.total_harga)}
                </span>
              </div>

              <p className="font-display text-base font-bold text-[#1C1917]">
                {item.nama_menu}{' '}
                <span className="font-semibold text-[#57534E] tabular-nums">
                  ({item.jumlah_porsi} porsi)
                </span>
              </p>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#57534E]">
                <span className="font-semibold text-[#292524]">{item.nama_pemesan}</span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                  {item.no_hp}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  {item.alamat_antar}
                </span>
              </div>

              {item.catatan_acara && (
                <p className="text-xs text-[#78716C]">Catatan: {item.catatan_acara}</p>
              )}
            </motion.li>
          ))}
        </ul>
      )}
    </section>
  );
}

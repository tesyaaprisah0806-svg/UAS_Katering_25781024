import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Flame,
  Truck,
  XCircle,
  RotateCcw,
  Calendar,
  MapPin,
  Phone,
  RefreshCw,
  Plus,
} from 'lucide-react';
import { OrderStatusBadge, KategoriBadge, AlergenBadges } from './Badges';
import { formatRupiah, formatTanggal } from '../lib/api';
import { listContainerVariants, listItemVariants, transitions } from '../lib/motion';

export function KitchenPanel({
  orders,
  ringkasan,
  loading,
  error,
  busyId,
  onRefresh,
  onUpdateStatus,
  onOpenNewOrder,
  onSearchCustomer,
}) {
  const [confirmCancelId, setConfirmCancelId] = useState(null);

  return (
    <section aria-labelledby="dapur-heading" className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-[#E7DDD0] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="dapur-heading" className="font-display text-2xl font-bold text-[#1C1917]">
            Daftar Kerja Dapur
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-[#57534E]">
            Diurutkan berdasarkan <strong className="text-[#92400E]">tanggal acara paling dekat</strong>. Pesanan berstatus{' '}
            <em>dikirim</em> atau <em>batal</em> otomatis berpindah ke Riwayat Pemesan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-sm tabular-nums">
          <div className="flex items-center gap-4 rounded-xl border border-[#E7DDD0] bg-white px-4 py-2">
            <div>
              <span className="text-xs text-[#78716C]">Aktif</span>
              <p className="font-bold text-[#1C1917]">{ringkasan.total_aktif}</p>
            </div>
            <div className="h-6 w-px bg-[#E7DDD0]" aria-hidden="true" />
            <div>
              <span className="text-xs text-[#9A3412]">Dimasak</span>
              <p className="font-bold text-[#B45309]">{ringkasan.dimasak}</p>
            </div>
            <div className="h-6 w-px bg-[#E7DDD0]" aria-hidden="true" />
            <div>
              <span className="text-xs text-[#78716C]">Total Porsi</span>
              <p className="font-bold text-[#1C1917]">{ringkasan.total_porsi}</p>
            </div>
          </div>

          <motion.button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            whileTap={{ scale: 0.97 }}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-[#E7DDD0] bg-white px-3.5 text-sm font-semibold text-[#292524] hover:border-[#B45309] hover:bg-[#FFFBEB]"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Segarkan</span>
          </motion.button>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#991B1B]">
          {error}
        </div>
      )}

      {loading && orders.length === 0 ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-32 animate-pulse rounded-2xl border border-[#E7DDD0] bg-white" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D6CBC0] bg-white px-6 py-12 text-center">
          <p className="font-display text-lg font-bold text-[#292524]">Tidak ada pesanan aktif di dapur</p>
          <p className="mt-1 text-sm text-[#57534E]">Catat pesanan baru untuk menjadwalkan produksi dapur.</p>
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={onOpenNewOrder}
            className="mt-5 inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-[#B45309] px-4 text-sm font-semibold text-white hover:bg-[#92400E]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Catat Pesanan Baru</span>
          </motion.button>
        </div>
      ) : (
        <motion.ol
          variants={listContainerVariants}
          initial="hidden"
          animate="visible"
          className="divide-y divide-[#EFE7DC] overflow-hidden rounded-2xl border border-[#E7DDD0] bg-white"
        >
          <AnimatePresence initial={false}>
            {orders.map((item) => {
              const isBusy = busyId === item.id;
              const isConfirming = confirmCancelId === item.id;

              return (
                <motion.li
                  key={item.id}
                  layout
                  variants={listItemVariants}
                  initial="hidden"
                  animate="visible"
                  exit="exit"
                  className="px-4 py-4 sm:px-6 sm:py-5 hover:bg-[#FCF9F4] transition-colors"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="flex items-start gap-4 min-w-0 flex-1">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E7DDD0] bg-[#FAF6F0] text-sm font-bold text-[#92400E] tabular-nums">
                        #{item.urutan_kerja}
                      </div>

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] px-2.5 py-0.5 text-xs font-bold text-[#92400E] tabular-nums">
                            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                            {formatTanggal(item.tanggal_acara)}
                          </span>
                          <OrderStatusBadge status={item.status} />
                          <KategoriBadge kategori={item.kategori} />
                        </div>

                        <h3 className="font-display text-lg font-bold text-[#1C1917]">
                          {item.nama_menu}{' '}
                          <span className="font-semibold text-[#B45309] tabular-nums">
                            × {item.jumlah_porsi} porsi
                          </span>
                        </h3>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#57534E]">
                          <button
                            type="button"
                            onClick={() => onSearchCustomer(item.no_hp)}
                            className="cursor-pointer font-semibold text-[#292524] hover:text-[#B45309] hover:underline"
                          >
                            Pemesan: {item.nama_pemesan}
                          </button>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Phone className="h-3.5 w-3.5 text-[#78716C]" aria-hidden="true" />
                            {item.no_hp}
                          </span>
                          <span className="font-semibold text-[#292524] tabular-nums">
                            Total {formatRupiah(item.total_harga)}
                          </span>
                        </div>

                        <p className="flex items-start gap-1.5 text-sm text-[#44403C]">
                          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" aria-hidden="true" />
                          <span>{item.alamat_antar}</span>
                        </p>

                        <div className="flex flex-wrap items-center gap-3 pt-0.5">
                          <AlergenBadges alergenList={item.alergen_list} />
                          {item.catatan_acara && (
                            <span className="text-xs text-[#57534E]">
                              Catatan: {item.catatan_acara}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Aksi Status Dapur */}
                    <div className="flex flex-wrap items-center gap-2 lg:shrink-0 lg:justify-end">
                      {item.status === 'baru' ? (
                        <motion.button
                          type="button"
                          disabled={isBusy}
                          whileTap={{ scale: 0.97 }}
                          onClick={() => onUpdateStatus(item.id, 'dimasak')}
                          className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#B45309] px-3.5 text-xs font-semibold text-white hover:bg-[#92400E] disabled:opacity-50"
                        >
                          <Flame className="h-4 w-4" aria-hidden="true" />
                          <span>Mulai Masak</span>
                        </motion.button>
                      ) : (
                        <>
                          <motion.button
                            type="button"
                            disabled={isBusy}
                            whileTap={{ scale: 0.97 }}
                            onClick={() => onUpdateStatus(item.id, 'dikirim')}
                            className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#15803D] px-3.5 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-50"
                          >
                            <Truck className="h-4 w-4" aria-hidden="true" />
                            <span>Tandai Dikirim</span>
                          </motion.button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => onUpdateStatus(item.id, 'baru')}
                            className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#D6CBC0] bg-white px-3 text-xs font-semibold text-[#44403C] hover:bg-[#FAF6F0]"
                          >
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Baru</span>
                          </button>
                        </>
                      )}

                      {!isConfirming ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmCancelId(item.id)}
                          className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#FECACA] bg-white px-3 text-xs font-semibold text-[#B91C1C] hover:bg-[#FEF2F2]"
                        >
                          <XCircle className="h-4 w-4" aria-hidden="true" />
                          <span>Batal</span>
                        </button>
                      ) : (
                        <div className="flex items-center gap-1.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1.5">
                          <span className="text-xs font-medium text-[#991B1B]">Batalkan?</span>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setConfirmCancelId(null);
                              onUpdateStatus(item.id, 'batal');
                            }}
                            className="cursor-pointer rounded-lg bg-[#B91C1C] px-2.5 py-1.5 text-xs font-semibold text-white"
                          >
                            Ya
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmCancelId(null)}
                            className="cursor-pointer rounded-lg px-2 py-1.5 text-xs font-semibold text-[#57534E]"
                          >
                            Tidak
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </motion.ol>
      )}
    </section>
  );
}

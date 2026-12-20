import React, { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence, LayoutGroup, MotionConfig } from 'framer-motion';
import {
  ChefHat,
  UtensilsCrossed,
  BookOpen,
  History,
  Plus,
  LogOut,
  CheckCircle2,
} from 'lucide-react';
import { api } from './lib/api';
import { transitions } from './lib/motion';
import { LoginView } from './components/LoginView';
import { KitchenPanel } from './components/KitchenPanel';
import { MenuPanel } from './components/MenuPanel';
import { HistoryPanel } from './components/HistoryPanel';
import { OrderFormModal } from './components/OrderFormModal';

const TABS = [
  { id: 'dapur', label: 'Daftar Dapur', Icon: UtensilsCrossed },
  { id: 'menu', label: 'Menu & Alergen', Icon: BookOpen },
  { id: 'riwayat', label: 'Riwayat Pemesan', Icon: History },
];

export default function App() {
  const [authChecked, setAuthChecked] = useState(false);
  const [petugas, setPetugas] = useState(null);
  const [activeTab, setActiveTab] = useState('dapur');

  const [orders, setOrders] = useState([]);
  const [ringkasan, setRingkasan] = useState({ total_aktif: 0, baru: 0, dimasak: 0, total_porsi: 0 });
  const [loadingDapur, setLoadingDapur] = useState(false);
  const [dapurError, setDapurError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [historyQuery, setHistoryQuery] = useState('');
  const [toast, setToast] = useState('');

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast((c) => (c === msg ? '' : c)), 3400);
  }, []);

  const loadDapur = useCallback(async () => {
    setLoadingDapur(true);
    setDapurError('');
    try {
      const res = await api.listDapur();
      setOrders(res.data || []);
      setRingkasan(res.ringkasan || { total_aktif: 0, baru: 0, dimasak: 0, total_porsi: 0 });
    } catch (err) {
      if (err.status === 401) setPetugas(null);
      else setDapurError(err.message || 'Gagal memuat daftar kerja dapur.');
    } finally {
      setLoadingDapur(false);
    }
  }, []);

  useEffect(() => {
    api
      .me()
      .then((res) => setPetugas(res.data.petugas))
      .catch(() => setPetugas(null))
      .finally(() => setAuthChecked(true));
  }, []);

  useEffect(() => {
    if (petugas) loadDapur();
  }, [petugas, loadDapur]);

  async function handleUpdateStatus(id, status) {
    setBusyId(id);
    try {
      await api.updateStatusPesanan(id, status);
      await loadDapur();
      showToast(`Status pesanan diperbarui menjadi ${status}.`);
    } catch (err) {
      if (err.status === 401) setPetugas(null);
      else setDapurError(err.message || 'Gagal memperbarui status.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleLogout() {
    try {
      await api.logout();
    } finally {
      setPetugas(null);
      setOrders([]);
      setOrderModalOpen(false);
    }
  }

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#FDFBF7] flex items-center justify-center">
        <p className="text-sm font-medium text-[#57534E]">Memeriksa sesi petugas katering...</p>
      </div>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      {!petugas ? (
        <LoginView
          onSuccess={(p) => {
            setPetugas(p);
            setActiveTab('dapur');
          }}
        />
      ) : (
        <div className="min-h-screen bg-[#FDFBF7] text-[#292524] flex flex-col">
          <header className="sticky top-0 z-30 border-b border-[#E7DDD0] bg-white/95 backdrop-blur-sm">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#B45309] text-white">
                  <ChefHat className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h1 className="font-display text-lg font-bold text-[#1C1917] leading-tight">
                    Dapur Katering
                  </h1>
                  <p className="text-xs text-[#57534E]">
                    {petugas.nama_lengkap} · <span className="capitalize">{petugas.peran}</span>
                  </p>
                </div>
              </div>

              <LayoutGroup>
                <nav aria-label="Navigasi utama" className="flex items-center gap-1 rounded-xl border border-[#E7DDD0] bg-[#FAF6F0] p-1">
                  {TABS.map((tab) => {
                    const active = activeTab === tab.id;
                    const Icon = tab.Icon;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        aria-current={active ? 'page' : undefined}
                        className={`relative flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg px-3.5 text-sm font-semibold transition-colors ${
                          active ? 'text-[#1C1917]' : 'text-[#57534E] hover:text-[#1C1917]'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="activeKateringTab"
                            transition={transitions.spring}
                            className="absolute inset-0 rounded-lg bg-white shadow-sm ring-1 ring-[#E7DDD0]"
                          />
                        )}
                        <Icon className="relative z-10 h-4 w-4" aria-hidden="true" />
                        <span className="relative z-10">{tab.label}</span>
                      </button>
                    );
                  })}
                </nav>
              </LayoutGroup>

              <div className="flex items-center gap-2">
                <motion.button
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setOrderModalOpen(true)}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-[#B45309] px-4 text-sm font-semibold text-white hover:bg-[#92400E]"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Catat Pesanan</span>
                </motion.button>

                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Keluar dari akun petugas"
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#E7DDD0] bg-white px-3 text-sm font-semibold text-[#57534E] hover:border-[#FECACA] hover:bg-[#FEF2F2] hover:text-[#991B1B]"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Keluar</span>
                </button>
              </div>
            </div>
          </header>

          <AnimatePresence>
            {toast && (
              <motion.div
                role="status"
                aria-live="polite"
                initial={{ opacity: 0, y: -12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                className="fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-xl bg-[#292524] px-4 py-3 text-sm font-medium text-white shadow-lg"
              >
                <CheckCircle2 className="h-4 w-4 text-[#FBBF24] shrink-0" aria-hidden="true" />
                <span>{toast}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
            <AnimatePresence mode="wait">
              {activeTab === 'dapur' && (
                <motion.div key="tab-dapur" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={transitions.smooth}>
                  <KitchenPanel
                    orders={orders}
                    ringkasan={ringkasan}
                    loading={loadingDapur}
                    error={dapurError}
                    busyId={busyId}
                    onRefresh={loadDapur}
                    onUpdateStatus={handleUpdateStatus}
                    onOpenNewOrder={() => setOrderModalOpen(true)}
                    onSearchCustomer={(hp) => {
                      setHistoryQuery(hp);
                      setActiveTab('riwayat');
                    }}
                  />
                </motion.div>
              )}
              {activeTab === 'menu' && (
                <motion.div key="tab-menu" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={transitions.smooth}>
                  <MenuPanel onMenuChanged={(msg) => showToast(msg)} />
                </motion.div>
              )}
              {activeTab === 'riwayat' && (
                <motion.div key="tab-riwayat" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={transitions.smooth}>
                  <HistoryPanel initialQuery={historyQuery} />
                </motion.div>
              )}
            </AnimatePresence>
          </main>

          <footer className="border-t border-[#E7DDD0] bg-white/70 py-4 text-center text-xs text-[#78716C]">
            Dapur Katering · PMI 1326 Pemrograman API · NPM 25781024 · Menu &amp; pesanan tidak dihapus demi riwayat
          </footer>

          <OrderFormModal
            open={orderModalOpen}
            onClose={() => setOrderModalOpen(false)}
            onSaved={() => {
              setOrderModalOpen(false);
              setActiveTab('dapur');
              loadDapur();
              showToast('Pesanan baru berhasil masuk daftar kerja dapur.');
            }}
          />
        </div>
      )}
    </MotionConfig>
  );
}

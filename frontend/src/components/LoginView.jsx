import React, { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChefHat, Lock, User, AlertCircle, ArrowRight } from 'lucide-react';
import { api } from '../lib/api';
import { transitions } from '../lib/motion';

export function LoginView({ onSuccess }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const errorRef = useRef(null);

  async function handleSubmit(e) {
    e.preventDefault();
    const errs = {};
    if (!username.trim()) errs.username = 'Nama pengguna wajib diisi.';
    if (!password) errs.password = 'Kata sandi wajib diisi.';
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setErrorMessage('Lengkapi nama pengguna dan kata sandi petugas.');
      requestAnimationFrame(() => errorRef.current?.focus());
      return;
    }

    setLoading(true);
    setErrorMessage('');
    setFieldErrors({});
    try {
      const res = await api.login(username.trim(), password);
      onSuccess(res.data.petugas);
    } catch (err) {
      setErrorMessage(err.message || 'Gagal masuk. Periksa kembali kredensial Anda.');
      if (err.fields) setFieldErrors(err.fields);
      requestAnimationFrame(() => errorRef.current?.focus());
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FDFBF7] flex flex-col justify-center px-4 py-12">
      <motion.main
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={transitions.spring}
        className="mx-auto w-full max-w-md"
      >
        <div className="mb-8 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#B45309] text-white">
            <ChefHat className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-[#292524] leading-tight">
              Dapur Katering
            </h1>
            <p className="text-sm text-[#57534E]">
              Manajemen Menu, Pesanan &amp; Jadwal Masak
            </p>
          </div>
        </div>

        <section
          aria-labelledby="login-heading"
          className="rounded-2xl border border-[#E7DDD0] bg-white p-6 sm:p-8 shadow-sm"
        >
          <h2 id="login-heading" className="font-display text-xl font-bold text-[#1C1917]">
            Masuk Tim Katering
          </h2>
          <p className="mt-1 text-sm text-[#57534E]">
            Akses khusus 4 petugas katering. Pelanggan tidak ikut login ke aplikasi ini.
          </p>

          <AnimatePresence mode="wait">
            {errorMessage && (
              <motion.div
                key="login-err"
                ref={errorRef}
                role="alert"
                tabIndex={-1}
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="mt-5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-sm text-[#991B1B]"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{errorMessage}</span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
            <div>
              <label htmlFor="login-user" className="block text-sm font-semibold text-[#292524]">
                Nama pengguna
              </label>
              <div className="relative mt-1.5">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]" aria-hidden="true" />
                <input
                  id="login-user"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="contoh: nyak atau wong"
                  className="min-h-[44px] w-full rounded-xl border border-[#D6CBC0] bg-white pl-10 pr-3.5 text-sm text-[#1C1917]"
                />
              </div>
              {fieldErrors.username && <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.username}</p>}
            </div>

            <div>
              <label htmlFor="login-pass" className="block text-sm font-semibold text-[#292524]">
                Kata sandi
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]" aria-hidden="true" />
                <input
                  id="login-pass"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi petugas"
                  className="min-h-[44px] w-full rounded-xl border border-[#D6CBC0] bg-white pl-10 pr-3.5 text-sm text-[#1C1917]"
                />
              </div>
              {fieldErrors.password && <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.password}</p>}
            </div>

            <motion.button
              type="submit"
              disabled={loading}
              whileHover={loading ? undefined : { y: -1 }}
              whileTap={loading ? undefined : { scale: 0.98 }}
              transition={transitions.snappy}
              className="flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#B45309] px-4 text-sm font-semibold text-white hover:bg-[#92400E] disabled:opacity-60"
            >
              <span>{loading ? 'Memeriksa...' : 'Masuk ke Dapur'}</span>
              {!loading && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
            </motion.button>
          </form>
        </section>

        <p className="mt-5 text-center text-xs text-[#78716C]">
          PMI 1326 · Studi Kasus 5 (Katering) · NPM 25781024
        </p>
      </motion.main>
    </div>
  );
}

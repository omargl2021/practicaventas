import React, { useState } from 'react';
import {
  ArrowRight,
  Cpu,
  Eye,
  EyeOff,
  Lock,
  User,
} from 'lucide-react';
import { usePos } from '../context/PosContext';

export function LoginScreen() {
  const { signInWithCredentials } = usePos();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await signInWithCredentials(username, password);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-gradient-to-br from-[#060918] via-[#13123a] to-[#0a0f26] text-slate-100 flex items-center justify-center p-4 overflow-hidden">
      {/* Ambient glassmorphism orbs matching reference design */}
      <div className="pointer-events-none fixed -top-24 -left-24 w-[28rem] h-[28rem] rounded-full bg-cyan-500/20 blur-[110px]" />
      <div className="pointer-events-none fixed -bottom-28 -right-20 w-[34rem] h-[34rem] rounded-full bg-indigo-600/25 blur-[120px]" />
      <div className="pointer-events-none fixed top-[38%] left-[44%] w-80 h-80 rounded-full bg-violet-600/15 blur-[110px]" />

      {/* Centered Frosted Glass Login Card */}
      <div className="relative z-10 w-full max-w-[430px] rounded-3xl bg-white/[0.07] backdrop-blur-2xl border border-white/15 shadow-[0_24px_80px_rgba(0,0,0,0.55)] px-8 py-9">
        {/* Top Brand Icon & Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-tr from-cyan-400 via-sky-500 to-indigo-600 shadow-lg shadow-cyan-500/30 mb-4">
            <Cpu className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white">TechGlass POS</h1>
          <p className="text-sm text-slate-400 mt-1.5">Sistema de Punto de Venta &amp; Hardware</p>
        </div>

        {/* Username + Password Form */}
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label
              htmlFor="login-user"
              className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-2"
            >
              Usuario
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="login-user"
                type="text"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Ej. admin o vendedor"
                className="w-full pl-10 pr-4 py-3 bg-white/[0.06] border border-white/12 rounded-xl text-sm text-white placeholder-slate-400/75 focus:outline-none focus:ring-2 focus:ring-cyan-400/40 focus:border-cyan-400/80 transition"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="login-pass"
              className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-2"
            >
              Contraseña
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="login-pass"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-10 py-3 bg-white/[0.06] border border-white/12 rounded-xl text-sm text-white placeholder-slate-400/75 focus:outline-none focus:ring-2 focus:ring-cyan-400/40 focus:border-cyan-400/80 transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition cursor-pointer"
                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 px-4 bg-gradient-to-r from-cyan-400 via-sky-500 to-indigo-600 hover:from-cyan-300 hover:via-sky-400 hover:to-indigo-500 disabled:opacity-60 text-white font-semibold text-sm rounded-xl shadow-lg shadow-cyan-500/25 transition transform active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>{submitting ? 'Iniciando sesión...' : 'Iniciar Sesión'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}

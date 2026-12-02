import React, { useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Store,
  UserCheck,
  UserPlus,
  UserX,
  X,
} from 'lucide-react';
import { usePos, type CreatedStaffResult } from '../context/PosContext';
import { getInitials } from '../lib/format';
import { generateStrongPassword, normalizeUsername } from '../lib/validation';
import type { ShiftType, UserRole } from '../types/pos';

const SHIFTS: ShiftType[] = ['Completo', 'Matutino', 'Vespertino', 'Nocturno'];

export function StaffView() {
  const {
    profile,
    staff,
    createStaffAccount,
    updateStaffRole,
    toggleStaffActive,
    showToast,
  } = usePos();

  const [modalOpen, setModalOpen] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(true);
  const [role, setRole] = useState<UserRole>('vendedor');
  const [shift, setShift] = useState<ShiftType>('Matutino');
  const [saving, setSaving] = useState(false);

  // One-time credentials reveal card right after creating an employee
  const [createdCredentials, setCreatedCredentials] = useState<CreatedStaffResult | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

  const openCreateModal = () => {
    setDisplayName('');
    setUsername('');
    setPassword(generateStrongPassword(10));
    setShowPassword(true);
    setRole('vendedor');
    setShift('Matutino');
    setModalOpen(true);
  };

  const handleDisplayNameChange = (value: string) => {
    setDisplayName(value);
    if (!username) {
      const suggestion = value
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '.')
        .replace(/^\.+|\.+$/g, '')
        .slice(0, 24);
      if (suggestion.length >= 3) {
        setUsername(suggestion);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await createStaffAccount({
        displayName,
        username: normalizeUsername(username),
        password,
        role,
        shift,
      });
      if (res.ok) {
        setModalOpen(false);
        setCreatedCredentials(res);
        setCopiedCreds(false);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleCopyCredentials = async () => {
    if (!createdCredentials?.username || !createdCredentials?.password) return;
    const text = `TechGlass POS\nEmpleado: ${createdCredentials.displayName}\nUsuario: ${createdCredentials.username}\nContraseña: ${createdCredentials.password}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCreds(true);
      showToast('Usuario y contraseña copiados al portapapeles', 'success');
      setTimeout(() => setCopiedCreds(false), 2500);
    } catch {
      showToast('Copia las credenciales manualmente desde el cuadro.', 'info');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="glass-panel rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">Gestión de personal</h2>
          <p className="text-sm text-slate-400 mt-1">
            Genera usuarios y contraseñas directamente desde el POS para Administradores y Vendedores.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-sm inline-flex items-center gap-2 transition cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          <UserPlus className="w-4 h-4" />
          <span>Nuevo empleado</span>
        </button>
      </div>

      {/* Staff Directory */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-300">
            Cuentas registradas ({staff.length})
          </h3>
          <span className="text-xs text-slate-500">
            Los permisos y suspensiones se guardan al instante en SQLite
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {staff.map((member) => {
            const isSelf = member.uid === profile?.uid;
            const isAdmin = member.role === 'admin';

            return (
              <div
                key={member.uid}
                className="glass-surface rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-xl border flex items-center justify-center font-bold text-sm shrink-0 ${
                        isAdmin
                          ? 'bg-cyan-500/15 border-cyan-400/35 text-cyan-300'
                          : 'bg-amber-500/15 border-amber-400/35 text-amber-300'
                      }`}
                    >
                      {getInitials(member.displayName)}
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-semibold text-white truncate">
                        {member.displayName}
                        {isSelf ? ' (Tú)' : ''}
                      </h4>
                      <p className="text-xs text-slate-400 mt-0.5 truncate">
                        <span className="font-mono text-cyan-300">@{member.username}</span> ·{' '}
                        {isAdmin ? 'Admin' : 'Vendedor'} · {member.shift}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`text-xs font-medium shrink-0 ${
                      member.active ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {member.active ? 'Activo' : 'Suspendido'}
                  </span>
                </div>

                <div className="pt-3.5 border-t border-white/10 flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-400">
                    {isAdmin ? 'Acceso total al sistema' : 'Solo caja y consulta'}
                  </span>

                  {isSelf ? (
                    <span className="text-slate-500 font-medium">Cuenta actual</span>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          void updateStaffRole(member.uid, isAdmin ? 'vendedor' : 'admin')
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-slate-200 inline-flex items-center gap-1 transition cursor-pointer whitespace-nowrap"
                        title={isAdmin ? 'Cambiar a Vendedor' : 'Promover a Administrador'}
                      >
                        {isAdmin ? (
                          <Store className="w-3.5 h-3.5 text-amber-400" />
                        ) : (
                          <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
                        )}
                        <span>{isAdmin ? 'Hacer vendedor' : 'Hacer admin'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void toggleStaffActive(member.uid, !member.active)}
                        className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-slate-300 transition cursor-pointer"
                        title={member.active ? 'Suspender acceso' : 'Reactivar acceso'}
                      >
                        {member.active ? (
                          <UserX className="w-3.5 h-3.5 text-rose-400" />
                        ) : (
                          <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
                        )}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Create Employee Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="glass-panel rounded-2xl p-6 w-full max-w-md shadow-2xl space-y-5">
            <div className="flex items-center justify-between pb-3.5 border-b border-white/10">
              <h3 className="text-lg font-bold text-white">Crear usuario de empleado</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg cursor-pointer"
                aria-label="Cerrar modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs text-slate-300 mb-1.5">Nombre completo</label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={displayName}
                  onChange={(e) => handleDisplayNameChange(e.target.value)}
                  placeholder="Ej. Laura Gómez"
                  className="w-full px-3.5 py-2.5 bg-slate-950/70 border border-white/15 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1.5">Nombre de usuario</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={32}
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))}
                  placeholder="Ej. lgomez o vendedor1"
                  className="w-full px-3.5 py-2.5 bg-slate-950/70 border border-white/15 rounded-xl font-mono text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Solo minúsculas, números, punto, guion o guion bajo (3–32 caracteres).
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs text-slate-300">Contraseña generada</label>
                  <button
                    type="button"
                    onClick={() => setPassword(generateStrongPassword(10))}
                    className="inline-flex items-center gap-1 text-xs font-medium text-cyan-400 hover:text-cyan-300 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Regenerar</span>
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    maxLength={64}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-3.5 pr-10 py-2.5 bg-slate-950/70 border border-white/15 rounded-xl font-mono text-sm text-white focus:outline-none focus:border-cyan-400"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1.5">Rol de acceso</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="w-full px-3.5 py-2.5 bg-slate-900 border border-white/15 rounded-xl text-sm text-white focus:outline-none focus:border-cyan-400"
                  >
                    <option value="vendedor">Vendedor</option>
                    <option value="admin">Administrador</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1.5">Turno</label>
                  <select
                    value={shift}
                    onChange={(e) => setShift(e.target.value as ShiftType)}
                    className="w-full px-3.5 py-2.5 bg-slate-900 border border-white/15 rounded-xl text-sm text-white focus:outline-none focus:border-cyan-400"
                  >
                    {SHIFTS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-sm text-slate-200 transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60 text-slate-950 font-semibold text-sm transition cursor-pointer"
                >
                  {saving ? 'Creando cuenta...' : 'Crear usuario'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* One-Time Generated Credentials Hand-Off Modal */}
      {createdCredentials && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="glass-panel rounded-2xl p-6 w-full max-w-md shadow-2xl space-y-5">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-400 flex items-center justify-center shrink-0">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">Credenciales generadas</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Comparte estos datos con {createdCredentials.displayName}. Por seguridad, la contraseña no vuelve a mostrarse después de cerrar esta ventana.
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-slate-950/70 border border-white/10 p-4 space-y-2.5 text-sm font-mono">
              <div className="flex justify-between gap-2">
                <span className="text-slate-400 font-sans text-xs">Usuario:</span>
                <span className="text-cyan-300 font-semibold select-all">
                  {createdCredentials.username}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400 font-sans text-xs">Contraseña:</span>
                <span className="text-emerald-300 font-semibold select-all">
                  {createdCredentials.password}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400 font-sans text-xs">Rol asignado:</span>
                <span className="text-white font-sans text-xs font-medium">
                  {createdCredentials.role === 'admin' ? 'Administrador' : 'Vendedor'}
                </span>
              </div>
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => void handleCopyCredentials()}
                className="flex-1 py-2.5 px-4 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-2 transition cursor-pointer"
              >
                {copiedCreds ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copiedCreds ? 'Copiado' : 'Copiar credenciales'}</span>
              </button>
              <button
                type="button"
                onClick={() => setCreatedCredentials(null)}
                className="py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 text-sm font-medium transition cursor-pointer"
              >
                Listo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

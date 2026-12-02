import React, { useEffect, useState } from 'react';
import { Save, Sliders } from 'lucide-react';
import { usePos } from '../context/PosContext';

export function SettingsView() {
  const { settings, saveStoreSettings } = usePos();

  const [storeName, setStoreName] = useState(settings.storeName);
  const [address, setAddress] = useState(settings.address);
  const [rfc, setRfc] = useState(settings.rfc);
  const [taxRate, setTaxRate] = useState(String(settings.taxRate));
  const [lowStockThreshold, setLowStockThreshold] = useState(String(settings.lowStockThreshold));
  const [ticketFooter, setTicketFooter] = useState(settings.ticketFooter);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setStoreName(settings.storeName);
    setAddress(settings.address);
    setRfc(settings.rfc);
    setTaxRate(String(settings.taxRate));
    setLowStockThreshold(String(settings.lowStockThreshold));
    setTicketFooter(settings.ticketFooter);
  }, [settings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveStoreSettings({
        storeName,
        address,
        rfc,
        currency: 'MXN',
        taxRate: parseFloat(taxRate) || 0,
        lowStockThreshold: parseInt(lowStockThreshold, 10) || 3,
        ticketFooter,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="glass-panel rounded-2xl p-6 flex items-start gap-4">
        <div className="w-11 h-11 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 flex items-center justify-center shrink-0">
          <Sliders className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-white">Ajustes de tienda e impuestos</h2>
          <p className="text-sm text-slate-400 mt-1">
            Personaliza los datos fiscales del ticket térmico, la tasa de IVA en MXN y los umbrales de alerta de inventario.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="glass-panel rounded-2xl p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-slate-300 mb-1.5">Nombre comercial</label>
            <input
              type="text"
              required
              maxLength={80}
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-950/70 border border-white/15 rounded-xl text-sm text-white focus:outline-none focus:border-cyan-400"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1.5">RFC (aparece en ticket)</label>
            <input
              type="text"
              maxLength={24}
              value={rfc}
              onChange={(e) => setRfc(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-950/70 border border-white/15 rounded-xl font-mono text-sm text-white uppercase focus:outline-none focus:border-cyan-400"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs text-slate-300 mb-1.5">Dirección de sucursal</label>
          <input
            type="text"
            maxLength={160}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-slate-950/70 border border-white/15 rounded-xl text-sm text-white focus:outline-none focus:border-cyan-400"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-white/10">
          <div>
            <label className="block text-xs text-slate-300 mb-1.5">Moneda</label>
            <input
              type="text"
              value="MXN ($)"
              disabled
              className="w-full px-3.5 py-2.5 bg-slate-900/60 border border-white/10 rounded-xl font-mono text-sm text-slate-400 cursor-not-allowed"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1.5">Tasa de IVA (%)</label>
            <input
              type="number"
              required
              min="0"
              max="50"
              step="0.5"
              value={taxRate}
              onChange={(e) => setTaxRate(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-950/70 border border-white/15 rounded-xl font-mono tabular-nums text-sm text-white focus:outline-none focus:border-cyan-400"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Por defecto 16% (puedes usar 8% fronterizo o 0%)
            </p>
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1.5">Alerta stock bajo (uds.)</label>
            <input
              type="number"
              required
              min="1"
              max="100"
              step="1"
              value={lowStockThreshold}
              onChange={(e) => setLowStockThreshold(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-950/70 border border-white/15 rounded-xl font-mono tabular-nums text-sm text-white focus:outline-none focus:border-cyan-400"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs text-slate-300 mb-1.5">Mensaje al pie del ticket</label>
          <input
            type="text"
            maxLength={160}
            value={ticketFooter}
            onChange={(e) => setTicketFooter(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-slate-950/70 border border-white/15 rounded-xl text-sm text-white focus:outline-none focus:border-cyan-400"
          />
        </div>

        <div className="pt-3 border-t border-white/10 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60 text-slate-950 font-semibold text-sm inline-flex items-center gap-2 transition cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Guardando...' : 'Guardar configuración'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

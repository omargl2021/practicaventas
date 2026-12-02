import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  Calculator,
  Download,
  Package,
  Receipt,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { usePos } from '../context/PosContext';
import {
  exportCashCutsToCsv,
  exportInventoryToCsv,
  exportSalesToCsv,
  formatDateTime,
  formatMXN,
  formatShortDate,
  toMillis,
} from '../lib/format';

const PAYMENT_COLORS: Record<string, string> = {
  Efectivo: '#10b981',
  Tarjeta: '#06b6d4',
  Transferencia: '#818cf8',
};

export function ReportsView() {
  const { products, sales, cashCuts, settings, recordCashCut, showToast } = usePos();

  const [periodLabel, setPeriodLabel] = useState(
    `Corte ${new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium' }).format(new Date())}`
  );
  const [countedCashInput, setCountedCashInput] = useState('');
  const [cutNotes, setCutNotes] = useState('');
  const [savingCut, setSavingCut] = useState(false);

  // Core KPIs
  const totalRevenue = useMemo(() => sales.reduce((sum, s) => sum + s.total, 0), [sales]);
  const lowStockCount = useMemo(
    () =>
      products.filter((p) => p.stock <= (p.minStock || settings.lowStockThreshold)).length,
    [products, settings.lowStockThreshold]
  );
  const inventoryValue = useMemo(
    () => products.reduce((sum, p) => sum + p.price * p.stock, 0),
    [products]
  );

  // Sales since last cash cut (open register period)
  const lastCutMillis = useMemo(() => {
    if (cashCuts.length === 0) return 0;
    return toMillis(cashCuts[0].createdAt);
  }, [cashCuts]);

  const openPeriodSales = useMemo(() => {
    if (lastCutMillis === 0) return sales;
    return sales.filter((s) => toMillis(s.createdAt) > lastCutMillis);
  }, [sales, lastCutMillis]);

  const openBreakdown = useMemo(() => {
    let totalEfectivo = 0;
    let totalTarjeta = 0;
    let totalTransferencia = 0;
    for (const s of openPeriodSales) {
      if (s.paymentMethod === 'Efectivo') totalEfectivo += s.total;
      else if (s.paymentMethod === 'Tarjeta') totalTarjeta += s.total;
      else totalTransferencia += s.total;
    }
    const grossTotal = totalEfectivo + totalTarjeta + totalTransferencia;
    return {
      salesCount: openPeriodSales.length,
      totalEfectivo,
      totalTarjeta,
      totalTransferencia,
      grossTotal,
    };
  }, [openPeriodSales]);

  // Chart 1: Daily sales trend
  const dailySeries = useMemo(() => {
    const map = new Map<string, { label: string; ingresos: number; tickets: number; sortKey: number }>();
    for (const s of sales) {
      const ms = toMillis(s.createdAt);
      const d = new Date(ms);
      const key = d.toISOString().slice(0, 10);
      const label = formatShortDate(d);
      const current = map.get(key) ?? { label, ingresos: 0, tickets: 0, sortKey: d.setHours(0, 0, 0, 0) };
      current.ingresos = Math.round((current.ingresos + s.total) * 100) / 100;
      current.tickets += 1;
      map.set(key, current);
    }
    return Array.from(map.values()).sort((a, b) => a.sortKey - b.sortKey);
  }, [sales]);

  // Chart 2: Sales by hardware category
  const categorySeries = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of sales) {
      const cat = s.primaryCategory || 'Hardware';
      map.set(cat, Math.round(((map.get(cat) ?? 0) + s.total) * 100) / 100);
    }
    return Array.from(map.entries())
      .map(([categoria, total]) => ({
        categoria: categoria.length > 18 ? `${categoria.slice(0, 16)}…` : categoria,
        fullCategoria: categoria,
        total,
      }))
      .sort((a, b) => b.total - a.total);
  }, [sales]);

  // Chart 3: Payment method split
  const paymentSeries = useMemo(() => {
    const totals: Record<string, number> = {
      Efectivo: 0,
      Tarjeta: 0,
      Transferencia: 0,
    };
    for (const s of sales) {
      totals[s.paymentMethod] = Math.round(((totals[s.paymentMethod] ?? 0) + s.total) * 100) / 100;
    }
    return Object.entries(totals)
      .filter(([, value]) => value > 0)
      .map(([name, value]) => ({ name, value }));
  }, [sales]);

  const parsedCountedCash = useMemo(() => {
    const n = parseFloat(countedCashInput);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  }, [countedCashInput]);

  const cashDifference = Math.round((parsedCountedCash - openBreakdown.totalEfectivo) * 100) / 100;

  const handleSaveCashCut = async (e: React.FormEvent) => {
    e.preventDefault();
    if (countedCashInput.trim() === '') {
      showToast('Captura el efectivo contado físicamente en caja.', 'error');
      return;
    }
    setSavingCut(true);
    try {
      const ok = await recordCashCut({
        periodLabel,
        salesCount: openBreakdown.salesCount,
        totalEfectivo: openBreakdown.totalEfectivo,
        totalTarjeta: openBreakdown.totalTarjeta,
        totalTransferencia: openBreakdown.totalTransferencia,
        grossTotal: openBreakdown.grossTotal,
        expectedCash: openBreakdown.totalEfectivo,
        countedCash: parsedCountedCash,
        notes: cutNotes,
      });
      if (ok) {
        setCountedCashInput('');
        setCutNotes('');
      }
    } finally {
      setSavingCut(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + CSV Export Suite */}
      <div className="glass-panel rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">Reportes financieros y corte de caja</h2>
          <p className="text-sm text-slate-400 mt-1">
            Métricas en tiempo real, gráficas de ventas, arqueo de caja y exportación en formato CSV.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (sales.length === 0) return showToast('No hay ventas para exportar.', 'info');
              exportSalesToCsv(sales);
              showToast('Reporte de ventas descargado (CSV)', 'success');
            }}
            className="px-3.5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ventas CSV</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (products.length === 0) return showToast('No hay inventario para exportar.', 'info');
              exportInventoryToCsv(products);
              showToast('Valoración de inventario descargada (CSV)', 'success');
            }}
            className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 font-medium text-xs inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Inventario CSV</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (cashCuts.length === 0) return showToast('Aún no hay cortes registrados.', 'info');
              exportCashCutsToCsv(cashCuts);
              showToast('Historial de cortes descargado (CSV)', 'success');
            }}
            className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 font-medium text-xs inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Cortes CSV</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="glass-surface rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Ingresos totales</span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-mono tabular-nums font-bold text-white">
            {formatMXN(totalRevenue)}
          </p>
          <p className="text-xs text-emerald-400">Acumulado histórico ({settings.currency})</p>
        </div>

        <div className="glass-surface rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Tickets emitidos</span>
            <Receipt className="w-4 h-4 text-cyan-400" />
          </div>
          <p className="text-2xl font-mono tabular-nums font-bold text-white">{sales.length}</p>
          <p className="text-xs text-slate-400">
            Ticket promedio:{' '}
            <span className="font-mono tabular-nums text-slate-200">
              {formatMXN(sales.length > 0 ? totalRevenue / sales.length : 0)}
            </span>
          </p>
        </div>

        <div className="glass-surface rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Alertas de stock bajo</span>
            <AlertTriangle className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-2xl font-mono tabular-nums font-bold text-white">{lowStockCount}</p>
          <p className="text-xs text-amber-400">
            Componentes ≤ umbral mínimo ({settings.lowStockThreshold} uds.)
          </p>
        </div>

        <div className="glass-surface rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Valor en almacén</span>
            <Package className="w-4 h-4 text-indigo-400" />
          </div>
          <p className="text-2xl font-mono tabular-nums font-bold text-white">
            {formatMXN(inventoryValue)}
          </p>
          <p className="text-xs text-slate-400">{products.length} SKUs en catálogo</p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Daily Revenue Area Chart */}
        <div className="xl:col-span-7 glass-panel rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-white">Tendencia de ingresos</h3>
              <p className="text-xs text-slate-400">Ventas diarias acumuladas en {settings.currency}</p>
            </div>
          </div>

          <div className="h-64 w-full">
            {dailySeries.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400 border border-dashed border-white/10 rounded-xl">
                Registra ventas en Caja para visualizar la curva de ingresos diarios.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dailySeries} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="revGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#06b6d4" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="label" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis
                    stroke="#94a3b8"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}k`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#f8fafc',
                    }}
                    formatter={(value: unknown) => [formatMXN(Number(value) || 0), 'Ingresos']}
                  />
                  <Area
                    type="monotone"
                    dataKey="ingresos"
                    stroke="#06b6d4"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#revGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Payment Method Breakdown */}
        <div className="xl:col-span-5 glass-panel rounded-2xl p-5 space-y-4">
          <div>
            <h3 className="text-base font-bold text-white">Distribución por método de pago</h3>
            <p className="text-xs text-slate-400">Proporción histórica de ingresos en caja</p>
          </div>

          <div className="h-48 w-full">
            {paymentSeries.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400 border border-dashed border-white/10 rounded-xl">
                Sin transacciones registradas todavía.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={paymentSeries}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={76}
                    paddingAngle={3}
                  >
                    {paymentSeries.map((entry) => (
                      <Cell key={entry.name} fill={PAYMENT_COLORS[entry.name] || '#06b6d4'} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#f8fafc',
                    }}
                    formatter={(value: unknown) => formatMXN(Number(value) || 0)}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10 text-xs">
            {(['Efectivo', 'Tarjeta', 'Transferencia'] as const).map((method) => {
              const amount = paymentSeries.find((p) => p.name === method)?.value ?? 0;
              return (
                <div key={method} className="space-y-0.5">
                  <span className="text-slate-400 block">{method}</span>
                  <span className="font-mono tabular-nums font-semibold text-white">
                    {formatMXN(amount)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Category Performance Bar Chart + Register Cash Cut (Corte de Caja) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Category Bar Chart */}
        <div className="xl:col-span-6 glass-panel rounded-2xl p-5 space-y-4">
          <div>
            <h3 className="text-base font-bold text-white">Ventas por categoría de hardware</h3>
            <p className="text-xs text-slate-400">Ingreso agrupado por categoría principal de cada ticket</p>
          </div>

          <div className="h-64 w-full">
            {categorySeries.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400 border border-dashed border-white/10 rounded-xl">
                Registra ventas para ver el desglose por familia de hardware.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categorySeries} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="categoria" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis
                    stroke="#94a3b8"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}k`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#f8fafc',
                    }}
                    formatter={(value: unknown) => [formatMXN(Number(value) || 0), 'Ventas']}
                  />
                  <Bar dataKey="total" fill="#06b6d4" radius={[6, 6, 0, 0]} maxBarSize={44} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Register Cash Cut Form */}
        <div className="xl:col-span-6 glass-panel rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calculator className="w-5 h-5 text-cyan-400" />
              <div>
                <h3 className="text-base font-bold text-white">Ejecutar corte de caja</h3>
                <p className="text-xs text-slate-400">
                  {openBreakdown.salesCount} ticket(s) desde el último cierre registrado
                </p>
              </div>
            </div>
            <span className="font-mono tabular-nums text-sm font-bold text-emerald-400">
              {formatMXN(openBreakdown.grossTotal)}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-3 py-3 border-y border-white/10 text-xs">
            <div>
              <span className="text-slate-400 block">Efectivo esperado</span>
              <span className="font-mono tabular-nums font-bold text-emerald-300 text-sm">
                {formatMXN(openBreakdown.totalEfectivo)}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block">Tarjeta</span>
              <span className="font-mono tabular-nums font-semibold text-white text-sm">
                {formatMXN(openBreakdown.totalTarjeta)}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block">Transferencia</span>
              <span className="font-mono tabular-nums font-semibold text-white text-sm">
                {formatMXN(openBreakdown.totalTransferencia)}
              </span>
            </div>
          </div>

          <form onSubmit={handleSaveCashCut} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1.5">Etiqueta del corte</label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={periodLabel}
                  onChange={(e) => setPeriodLabel(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-950/70 border border-white/15 rounded-xl text-sm text-white focus:outline-none focus:border-cyan-400"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs text-slate-300">Efectivo contado en caja</label>
                  <button
                    type="button"
                    onClick={() => setCountedCashInput(openBreakdown.totalEfectivo.toFixed(2))}
                    className="text-[11px] text-cyan-400 hover:text-cyan-300 cursor-pointer"
                  >
                    Cuadrar exacto
                  </button>
                </div>
                <input
                  type="number"
                  required
                  min="0"
                  step="0.01"
                  value={countedCashInput}
                  onChange={(e) => setCountedCashInput(e.target.value)}
                  placeholder={openBreakdown.totalEfectivo.toFixed(2)}
                  className="w-full px-3.5 py-2 bg-slate-950/70 border border-white/15 rounded-xl font-mono tabular-nums text-sm text-white focus:outline-none focus:border-cyan-400"
                />
              </div>
            </div>

            {countedCashInput !== '' && (
              <div className="flex items-center justify-between text-xs py-2 px-3 rounded-xl bg-white/[0.03] border border-white/10">
                <span className="text-slate-400">Diferencia de arqueo</span>
                <span
                  className={`font-mono tabular-nums font-bold ${
                    cashDifference === 0
                      ? 'text-emerald-400'
                      : cashDifference > 0
                        ? 'text-cyan-300'
                        : 'text-rose-400'
                  }`}
                >
                  {cashDifference === 0
                    ? 'Cuadrado ($0.00)'
                    : cashDifference > 0
                      ? `Sobrante +${formatMXN(cashDifference)}`
                      : `Faltante ${formatMXN(cashDifference)}`}
                </span>
              </div>
            )}

            <div>
              <label className="block text-xs text-slate-300 mb-1.5">Notas u observaciones</label>
              <input
                type="text"
                maxLength={300}
                value={cutNotes}
                onChange={(e) => setCutNotes(e.target.value)}
                placeholder="Ej. Fondo de caja verificado, sin incidencias."
                className="w-full px-3.5 py-2 bg-slate-950/70 border border-white/15 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
              />
            </div>

            <button
              type="submit"
              disabled={savingCut}
              className="w-full py-2.5 px-4 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60 text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Banknote className="w-4 h-4" />
              <span>{savingCut ? 'Guardando corte...' : 'Registrar corte de caja'}</span>
            </button>
          </form>
        </div>
      </div>

      {/* Historical Cash Cuts Table */}
      <div className="glass-panel rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white">Historial de cortes de caja</h3>
          <span className="font-mono tabular-nums text-xs text-slate-400">
            {cashCuts.length} cierres guardados
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/10 text-xs text-slate-400 font-medium bg-white/[0.02]">
                <th className="py-3 px-4">Fecha</th>
                <th className="py-3 px-4">Periodo</th>
                <th className="py-3 px-4">Responsable</th>
                <th className="py-3 px-4 text-right">Tickets</th>
                <th className="py-3 px-4 text-right">Total bruto</th>
                <th className="py-3 px-4 text-right">Efvo. contado</th>
                <th className="py-3 px-4 text-right">Diferencia</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8 text-sm">
              {cashCuts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 px-4 text-center text-xs text-slate-400">
                    Aún no se han registrado cortes de caja en SQLite.
                  </td>
                </tr>
              ) : (
                cashCuts.map((cut) => (
                  <tr key={cut.id} className="hover:bg-white/[0.03] transition">
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-400 whitespace-nowrap">
                      {formatDateTime(cut.createdAt)}
                    </td>
                    <td className="py-3 px-4 font-medium text-white">
                      <div>{cut.periodLabel}</div>
                      {cut.notes && <div className="text-xs text-slate-400 mt-0.5">{cut.notes}</div>}
                    </td>
                    <td className="py-3 px-4 text-slate-300 whitespace-nowrap">{cut.closedByName}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-300">
                      {cut.salesCount}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-white whitespace-nowrap">
                      {formatMXN(cut.grossTotal)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-200 whitespace-nowrap">
                      {formatMXN(cut.countedCash)}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                        cut.difference === 0
                          ? 'text-emerald-400'
                          : cut.difference > 0
                            ? 'text-cyan-300'
                            : 'text-rose-400'
                      }`}
                    >
                      {cut.difference === 0
                        ? '$0.00'
                        : cut.difference > 0
                          ? `+${formatMXN(cut.difference)}`
                          : formatMXN(cut.difference)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

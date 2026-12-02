import { useMemo, useState } from 'react';
import { Download, Eye, Receipt, Search } from 'lucide-react';
import { usePos } from '../context/PosContext';
import { exportSalesToCsv, formatDateTime, formatMXN } from '../lib/format';
import type { PaymentMethod, SaleRecord } from '../types/pos';

interface SalesViewProps {
  onOpenTicket: (sale: SaleRecord) => void;
}

export function SalesView({ onOpenTicket }: SalesViewProps) {
  const { sales, effectiveRole, showToast } = usePos();
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState<'Todos' | PaymentMethod>('Todos');

  const filteredSales = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sales.filter((s) => {
      const matchMethod = methodFilter === 'Todos' || s.paymentMethod === methodFilter;
      const matchSearch =
        !q ||
        s.folio.toLowerCase().includes(q) ||
        s.customerName.toLowerCase().includes(q) ||
        s.sellerName.toLowerCase().includes(q);
      return matchMethod && matchSearch;
    });
  }, [sales, search, methodFilter]);

  const totalFiltered = useMemo(
    () => filteredSales.reduce((sum, s) => sum + s.total, 0),
    [filteredSales]
  );

  const handleExport = () => {
    if (filteredSales.length === 0) {
      showToast('No hay ventas para exportar con el filtro actual.', 'info');
      return;
    }
    exportSalesToCsv(filteredSales);
    showToast(`${filteredSales.length} venta(s) exportadas a CSV`, 'success');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="glass-panel rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">Historial de ventas</h2>
          <p className="text-sm text-slate-400 mt-1">
            {effectiveRole === 'admin'
              ? 'Registro completo de transacciones emitidas en caja y reimpresión de tickets.'
              : 'Transacciones registradas por tu usuario en caja.'}
          </p>
        </div>

        <button
          type="button"
          onClick={handleExport}
          className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-sm inline-flex items-center gap-2 transition cursor-pointer whitespace-nowrap self-start md:self-auto"
        >
          <Download className="w-4 h-4" />
          <span>Exportar CSV</span>
        </button>
      </div>

      {/* Filters & Summary Strip */}
      <div className="glass-surface rounded-2xl p-4 flex flex-col lg:flex-row gap-3.5 lg:items-center justify-between">
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center flex-1">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar folio, cliente o vendedor..."
              className="w-full pl-10 pr-4 py-2 bg-slate-950/60 border border-white/10 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400/70 transition"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto">
            {(['Todos', 'Efectivo', 'Tarjeta', 'Transferencia'] as const).map((method) => (
              <button
                key={method}
                type="button"
                onClick={() => setMethodFilter(method)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition cursor-pointer ${
                  methodFilter === method
                    ? 'bg-cyan-500 text-slate-950 font-semibold'
                    : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {method}
              </button>
            ))}
          </div>
        </div>

        <div className="text-xs text-slate-400 font-mono tabular-nums whitespace-nowrap">
          {filteredSales.length} tickets · Total:{' '}
          <span className="text-emerald-400 font-semibold">{formatMXN(totalFiltered)}</span>
        </div>
      </div>

      {/* Sales Table */}
      <div className="glass-panel rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/10 text-xs text-slate-400 font-medium bg-white/[0.02]">
                <th className="py-3.5 px-4">Folio</th>
                <th className="py-3.5 px-4">Fecha / Hora</th>
                <th className="py-3.5 px-4">Vendedor</th>
                <th className="py-3.5 px-4">Cliente</th>
                <th className="py-3.5 px-4">Método</th>
                <th className="py-3.5 px-4 text-right">Artículos</th>
                <th className="py-3.5 px-4 text-right">Total</th>
                <th className="py-3.5 px-4 text-right">Ticket</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8 text-sm">
              {filteredSales.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 px-4 text-center text-slate-400">
                    <Receipt className="w-6 h-6 mx-auto mb-2 opacity-40" />
                    Aún no hay ventas registradas con estos filtros.
                  </td>
                </tr>
              ) : (
                filteredSales.map((sale) => (
                  <tr key={sale.id} className="hover:bg-white/[0.03] transition">
                    <td className="py-3.5 px-4 font-mono font-semibold text-cyan-300 whitespace-nowrap">
                      {sale.folio}
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-slate-400 whitespace-nowrap">
                      {formatDateTime(sale.createdAt)}
                    </td>
                    <td className="py-3.5 px-4 text-white whitespace-nowrap">{sale.sellerName}</td>
                    <td className="py-3.5 px-4 text-slate-300">{sale.customerName}</td>
                    <td className="py-3.5 px-4 text-xs text-slate-300 whitespace-nowrap">
                      {sale.paymentMethod}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-300">
                      {sale.itemCount}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-emerald-300 whitespace-nowrap">
                      {formatMXN(sale.total)}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOpenTicket(sale)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-xs font-medium text-slate-200 transition cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Ver</span>
                      </button>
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

import { Printer, X } from 'lucide-react';
import { formatDateTime, formatMXN } from '../lib/format';
import type { SaleRecord, StoreSettings } from '../types/pos';

interface TicketModalProps {
  sale: SaleRecord | null;
  settings: StoreSettings;
  loadingItems?: boolean;
  onClose: () => void;
}

export function TicketModal({ sale, settings, loadingItems = false, onClose }: TicketModalProps) {
  if (!sale) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ticket-modal-title"
    >
      <div className="bg-white text-slate-900 rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden">
        {/* Top bar (not printed) */}
        <div className="no-print flex items-center justify-between px-5 py-3.5 bg-slate-100 border-b border-slate-200">
          <span id="ticket-modal-title" className="text-xs font-semibold text-slate-600">
            Comprobante de venta · {sale.folio}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-500 hover:text-slate-900 p-1 rounded-lg transition cursor-pointer"
            aria-label="Cerrar ticket"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Printable 80mm thermal receipt body */}
        <div id="printable-ticket" className="p-6 font-mono text-xs text-slate-900 bg-white">
          <div className="text-center border-b border-dashed border-slate-300 pb-4 space-y-1">
            <h3 className="text-base font-bold uppercase tracking-wider text-slate-950">
              {settings.storeName}
            </h3>
            {settings.address && <p className="text-[11px] text-slate-600">{settings.address}</p>}
            {settings.rfc && <p className="text-[11px] text-slate-600">RFC: {settings.rfc}</p>}
          </div>

          <div className="py-3.5 space-y-1.5 border-b border-dashed border-slate-300 text-[11px]">
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Folio:</span>
              <span className="font-bold text-slate-900 tabular-nums">{sale.folio}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Fecha:</span>
              <span className="tabular-nums">{formatDateTime(sale.createdAt)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Atendió:</span>
              <span className="truncate max-w-[60%] text-right">{sale.sellerName}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Cliente:</span>
              <span className="truncate max-w-[60%] text-right">{sale.customerName}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Método de pago:</span>
              <span className="font-semibold">{sale.paymentMethod}</span>
            </div>
          </div>

          {/* Line items */}
          <div className="py-3.5 border-b border-dashed border-slate-300 space-y-2">
            <div className="flex justify-between text-[10px] font-bold uppercase text-slate-500 pb-1">
              <span>Concepto</span>
              <span>Importe</span>
            </div>
            {loadingItems ? (
              <p className="text-center text-slate-500 py-3">Cargando partidas...</p>
            ) : sale.items && sale.items.length > 0 ? (
              sale.items.map((item, idx) => (
                <div key={item.id || `${item.productId}_${idx}`} className="space-y-0.5">
                  <div className="flex justify-between gap-2">
                    <span className="font-medium text-slate-900 leading-tight">
                      {item.qty}x {item.name}
                    </span>
                    <span className="tabular-nums font-semibold shrink-0">
                      {formatMXN(item.lineTotal)}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-500 tabular-nums">
                    {item.sku} · {formatMXN(item.unitPrice)} c/u
                  </div>
                </div>
              ))
            ) : (
              <div className="flex justify-between text-slate-600">
                <span>{sale.itemCount} artículo(s) de hardware</span>
                <span className="tabular-nums">{formatMXN(sale.subtotal)}</span>
              </div>
            )}
          </div>

          {/* Totals */}
          <div className="py-3.5 space-y-1.5 border-b border-dashed border-slate-300 tabular-nums">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal:</span>
              <span>{formatMXN(sale.subtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>IVA ({sale.taxRate}%):</span>
              <span>{formatMXN(sale.taxAmount)}</span>
            </div>
            <div className="flex justify-between text-sm font-bold text-slate-950 pt-1.5 border-t border-slate-200">
              <span>TOTAL ({settings.currency}):</span>
              <span>{formatMXN(sale.total)}</span>
            </div>
            {sale.paymentMethod === 'Efectivo' && (
              <div className="pt-1.5 space-y-1 text-[11px] text-slate-700">
                <div className="flex justify-between">
                  <span>Efectivo recibido:</span>
                  <span>{formatMXN(sale.amountReceived)}</span>
                </div>
                <div className="flex justify-between font-bold text-slate-950">
                  <span>Cambio entregado:</span>
                  <span>{formatMXN(sale.changeGiven)}</span>
                </div>
              </div>
            )}
          </div>

          <div className="pt-4 text-center space-y-1">
            <p className="text-[11px] text-slate-600">{settings.ticketFooter}</p>
            <p className="text-[10px] text-slate-400">Conserve su ticket para garantía de hardware</p>
          </div>
        </div>

        {/* Actions (not printed) */}
        <div className="no-print px-6 pb-6 pt-2 flex gap-2.5 bg-white">
          <button
            type="button"
            onClick={handlePrint}
            className="flex-1 py-2.5 px-4 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-sans font-semibold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Imprimir Ticket</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-sans font-medium text-sm transition cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}

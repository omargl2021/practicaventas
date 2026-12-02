import { useMemo, useState } from 'react';
import {
  Banknote,
  Building2,
  CheckCircle2,
  CreditCard,
  Database,
  Minus,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import { HardwareIcon } from '../components/HardwareIcon';
import { usePos } from '../context/PosContext';
import { formatMXN } from '../lib/format';
import {
  PRODUCT_CATEGORIES,
  type CartItem,
  type PaymentMethod,
  type Product,
  type ProductCategory,
  type SaleRecord,
} from '../types/pos';

interface PosViewProps {
  onSaleCompleted: (sale: SaleRecord) => void;
}

const CATEGORY_SHORT_LABELS: Record<'Todos' | ProductCategory, string> = {
  Todos: 'Todos',
  Procesadores: 'CPUs',
  'Tarjetas Gráficas': 'GPUs',
  'Memoria & Almacenamiento': 'RAM / SSD',
  Periféricos: 'Periféricos',
  'Tarjetas Madre': 'Motherboards',
  'Fuentes & Gabinetes': 'PSU / Gabinetes',
};

const QUICK_CASH_AMOUNTS = [500, 1000, 5000, 10000];

export function PosView({ onSaleCompleted }: PosViewProps) {
  const {
    products,
    settings,
    isRealAdmin,
    loadingData,
    seedInitialCatalog,
    completeSale,
    showToast,
  } = usePos();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'Todos' | ProductCategory>('Todos');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Efectivo');
  const [cashInput, setCashInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchCat = selectedCategory === 'Todos' || p.category === selectedCategory;
      const matchSearch =
        !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [products, searchQuery, selectedCategory]);

  const subtotal = useMemo(
    () => Math.round(cart.reduce((sum, item) => sum + item.unitPrice * item.qty, 0) * 100) / 100,
    [cart]
  );
  const taxAmount = useMemo(
    () => Math.round(subtotal * (settings.taxRate / 100) * 100) / 100,
    [subtotal, settings.taxRate]
  );
  const total = useMemo(() => Math.round((subtotal + taxAmount) * 100) / 100, [subtotal, taxAmount]);

  const parsedCash = useMemo(() => {
    const val = parseFloat(cashInput);
    return Number.isFinite(val) && val >= 0 ? val : 0;
  }, [cashInput]);

  const cashShortfall = paymentMethod === 'Efectivo' ? Math.max(0, Math.round((total - parsedCash) * 100) / 100) : 0;
  const changeAmount = paymentMethod === 'Efectivo' ? Math.max(0, Math.round((parsedCash - total) * 100) / 100) : 0;
  const canCheckout =
    cart.length > 0 &&
    !submitting &&
    (paymentMethod !== 'Efectivo' || (parsedCash >= total && total > 0));

  const addToCart = (product: Product) => {
    if (product.stock <= 0) {
      showToast('Producto sin existencias disponibles.', 'error');
      return;
    }

    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        if (existing.qty >= product.stock) {
          showToast(`Stock máximo disponible (${product.stock} uds.) alcanzado.`, 'error');
          return prev;
        }
        return prev.map((i) =>
          i.productId === product.id ? { ...i, qty: i.qty + 1, maxStock: product.stock } : i
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          sku: product.sku,
          name: product.name,
          category: product.category,
          unitPrice: product.price,
          qty: 1,
          maxStock: product.stock,
        },
      ];
    });
  };

  const updateCartQty = (productId: string, delta: number) => {
    const liveProduct = products.find((p) => p.id === productId);
    const maxStock = liveProduct ? liveProduct.stock : 0;

    setCart((prev) => {
      const target = prev.find((i) => i.productId === productId);
      if (!target) return prev;
      const nextQty = target.qty + delta;
      if (nextQty <= 0) {
        return prev.filter((i) => i.productId !== productId);
      }
      if (nextQty > maxStock) {
        showToast('No hay suficiente inventario disponible.', 'error');
        return prev;
      }
      return prev.map((i) => (i.productId === productId ? { ...i, qty: nextQty, maxStock } : i));
    });
  };

  const clearCart = () => {
    setCart([]);
    setCashInput('');
  };

  const handleCheckout = async () => {
    if (!canCheckout) return;
    setSubmitting(true);
    try {
      const sale = await completeSale({
        cart,
        customerName: customerName.trim() || 'Público General',
        paymentMethod,
        amountReceived: paymentMethod === 'Efectivo' ? parsedCash : total,
      });
      if (sale) {
        setCart([]);
        setCustomerName('');
        setCashInput('');
        onSaleCompleted(sale);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedInitialCatalog();
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left: Search, category filters, and hardware catalog */}
      <div className="xl:col-span-8 space-y-5">
        <div className="glass-panel rounded-2xl p-4 flex flex-col gap-3.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar componente por nombre o SKU (ej. RTX 4070, CPU-R7)..."
              className="w-full pl-10 pr-4 py-2.5 bg-slate-950/60 border border-white/10 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400/70 transition"
            />
          </div>

          {/* Interactive segmented category filter buttons */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {(['Todos', ...PRODUCT_CATEGORIES] as const).map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition cursor-pointer ${
                    active
                      ? 'bg-cyan-500 text-slate-950 font-semibold'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {CATEGORY_SHORT_LABELS[cat]}
                </button>
              );
            })}
          </div>
        </div>

        {/* Catalog Grid */}
        {loadingData && products.length === 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="glass-surface rounded-2xl p-4 h-44 animate-pulse flex flex-col justify-between"
              >
                <div className="h-3 w-24 bg-white/10 rounded" />
                <div className="space-y-2">
                  <div className="h-4 w-3/4 bg-white/10 rounded" />
                  <div className="h-3 w-1/2 bg-white/5 rounded" />
                </div>
                <div className="h-5 w-28 bg-white/10 rounded" />
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="glass-panel rounded-2xl p-10 text-center space-y-4">
            <div className="w-12 h-12 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 flex items-center justify-center mx-auto">
              <Database className="w-6 h-6" />
            </div>
            <div className="space-y-1.5 max-w-md mx-auto">
              <h3 className="text-lg font-semibold text-white">Catálogo vacío en SQLite</h3>
              <p className="text-sm text-slate-400">
                {isRealAdmin
                  ? 'Carga el catálogo inicial de componentes de PC (CPUs, GPUs, RAM, SSD y periféricos) o agrega tus propios productos en Inventario.'
                  : 'Aún no hay productos registrados. Solicita a un Administrador que cargue el inventario inicial.'}
              </p>
            </div>
            {isRealAdmin && (
              <button
                type="button"
                onClick={handleSeed}
                disabled={seeding}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60 text-slate-950 font-semibold text-sm transition cursor-pointer"
              >
                <Database className="w-4 h-4" />
                <span>{seeding ? 'Cargando componentes...' : 'Cargar catálogo inicial de PC'}</span>
              </button>
            )}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="glass-surface rounded-2xl p-10 text-center text-sm text-slate-400">
            No se encontraron componentes que coincidan con «{searchQuery}» en esta categoría.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredProducts.map((product) => {
              const outOfStock = product.stock <= 0;
              const lowStock = !outOfStock && product.stock <= (product.minStock || settings.lowStockThreshold);
              const inCartQty = cart.find((i) => i.productId === product.id)?.qty ?? 0;

              return (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => !outOfStock && addToCart(product)}
                  disabled={outOfStock}
                  className={`text-left glass-surface rounded-2xl p-4 flex flex-col justify-between transition duration-150 group ${
                    outOfStock
                      ? 'opacity-45 cursor-not-allowed'
                      : 'hover:bg-slate-800/75 hover:border-cyan-400/45 cursor-pointer active:scale-[0.99]'
                  }`}
                >
                  <div className="space-y-3 w-full">
                    {/* Clean unboxed metadata header */}
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-slate-400 truncate">{product.sku}</span>
                      <span
                        className={`font-mono tabular-nums font-medium shrink-0 ${
                          outOfStock
                            ? 'text-rose-400'
                            : lowStock
                              ? 'text-amber-400'
                              : 'text-emerald-400'
                        }`}
                      >
                        {outOfStock ? 'Agotado' : `${product.stock} uds.`}
                      </span>
                    </div>

                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 flex items-center justify-center shrink-0">
                        <HardwareIcon iconKey={product.iconKey} className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-white leading-snug line-clamp-2">
                          {product.name}
                        </h3>
                        <p className="text-xs text-slate-400 mt-1 truncate">
                          {product.category}
                          {inCartQty > 0 ? ` · ${inCartQty} en orden` : ''}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-white/10 w-full flex items-center justify-between">
                    <span className="font-mono tabular-nums font-bold text-base text-cyan-300">
                      {formatMXN(product.price)}
                    </span>
                    <span className="w-8 h-8 rounded-lg bg-cyan-500/15 text-cyan-300 flex items-center justify-center group-hover:bg-cyan-500 group-hover:text-slate-950 transition">
                      <Plus className="w-4 h-4" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Right: Sticky Checkout & Cash Change Calculator */}
      <div className="xl:col-span-4 glass-panel rounded-2xl p-5 space-y-4 xl:sticky xl:top-6 shadow-2xl">
        <div className="flex items-center justify-between pb-3.5 border-b border-white/10">
          <div className="flex items-center gap-2">
            <ShoppingCart className="w-5 h-5 text-cyan-400" />
            <h2 className="text-base font-bold text-white">Orden actual</h2>
          </div>
          {cart.length > 0 && (
            <button
              type="button"
              onClick={clearCart}
              className="inline-flex items-center gap-1 text-xs font-medium text-rose-400 hover:text-rose-300 transition cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Vaciar</span>
            </button>
          )}
        </div>

        {/* Customer input */}
        <div>
          <label htmlFor="pos-customer" className="block text-xs text-slate-400 mb-1.5">
            Cliente
          </label>
          <input
            id="pos-customer"
            type="text"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            maxLength={100}
            placeholder="Público General"
            className="w-full px-3.5 py-2 bg-slate-950/60 border border-white/10 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400/70 transition"
          />
        </div>

        {/* Cart items list */}
        <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
          {cart.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400 border border-dashed border-white/10 rounded-xl">
              Selecciona componentes del catálogo para iniciar el cobro.
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={item.productId}
                className="flex items-center justify-between gap-2 py-2.5 border-b border-white/10 last:border-b-0"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-white truncate">{item.name}</p>
                  <p className="text-[11px] font-mono tabular-nums text-slate-400 mt-0.5">
                    {formatMXN(item.unitPrice)} × {item.qty} ={' '}
                    <span className="text-cyan-300">{formatMXN(item.unitPrice * item.qty)}</span>
                  </p>
                </div>
                <div className="flex items-center gap-1 bg-slate-950/70 rounded-lg p-1 border border-white/10 shrink-0">
                  <button
                    type="button"
                    onClick={() => updateCartQty(item.productId, -1)}
                    className="w-6 h-6 rounded hover:bg-white/10 flex items-center justify-center text-slate-300 cursor-pointer"
                    aria-label="Restar unidad"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-6 text-center font-mono tabular-nums text-xs font-semibold text-white">
                    {item.qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => updateCartQty(item.productId, 1)}
                    className="w-6 h-6 rounded hover:bg-white/10 flex items-center justify-center text-slate-300 cursor-pointer"
                    aria-label="Sumar unidad"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Totals summary */}
        <div className="pt-3.5 border-t border-white/10 space-y-2 text-sm tabular-nums">
          <div className="flex justify-between text-slate-400">
            <span>Subtotal</span>
            <span className="font-mono">{formatMXN(subtotal)}</span>
          </div>
          <div className="flex justify-between text-slate-400">
            <span>IVA ({settings.taxRate}%)</span>
            <span className="font-mono">{formatMXN(taxAmount)}</span>
          </div>
          <div className="flex justify-between items-baseline pt-2 border-t border-white/10">
            <span className="font-semibold text-white">Total ({settings.currency})</span>
            <span className="text-xl font-mono font-bold text-cyan-300">{formatMXN(total)}</span>
          </div>
        </div>

        {/* Payment Method Selector */}
        <div className="space-y-2">
          <span className="block text-xs text-slate-400">Método de pago</span>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'Efectivo', label: 'Efectivo', Icon: Banknote },
                { id: 'Tarjeta', label: 'Tarjeta', Icon: CreditCard },
                { id: 'Transferencia', label: 'Transf.', Icon: Building2 },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = paymentMethod === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPaymentMethod(id)}
                  className={`py-2 px-2 rounded-xl text-xs font-medium border flex flex-col items-center gap-1 transition cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-200'
                      : 'bg-slate-950/50 border-white/10 text-slate-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Cash Change Calculator */}
        {paymentMethod === 'Efectivo' && (
          <div className="pt-3 border-t border-white/10 space-y-2.5">
            <div className="flex items-center justify-between">
              <label htmlFor="cash-received" className="text-xs text-slate-300 font-medium">
                Efectivo recibido ({settings.currency})
              </label>
              {total > 0 && (
                <button
                  type="button"
                  onClick={() => setCashInput(total.toFixed(2))}
                  className="text-xs font-medium text-cyan-400 hover:text-cyan-300 cursor-pointer"
                >
                  Monto exacto
                </button>
              )}
            </div>

            <input
              id="cash-received"
              type="number"
              min="0"
              step="0.01"
              value={cashInput}
              onChange={(e) => setCashInput(e.target.value)}
              placeholder={total > 0 ? total.toFixed(2) : '0.00'}
              className="w-full px-3.5 py-2 bg-slate-950/70 border border-white/15 rounded-xl font-mono tabular-nums text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 transition"
            />

            {/* Quick bill denominations */}
            <div className="grid grid-cols-4 gap-1.5">
              {QUICK_CASH_AMOUNTS.map((amount) => (
                <button
                  key={amount}
                  type="button"
                  onClick={() => setCashInput(String(amount))}
                  className="py-1.5 px-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 font-mono tabular-nums text-[11px] text-slate-300 hover:text-white transition cursor-pointer whitespace-nowrap"
                >
                  ${amount.toLocaleString('es-MX')}
                </button>
              ))}
            </div>

            {/* Live Change / Shortfall Indicator */}
            {cart.length > 0 && (
              <div className="flex items-center justify-between pt-1 text-xs font-mono tabular-nums">
                {cashShortfall > 0 ? (
                  <>
                    <span className="text-amber-400 font-sans font-medium">Faltante por cubrir</span>
                    <span className="text-amber-300 font-bold">{formatMXN(cashShortfall)}</span>
                  </>
                ) : (
                  <>
                    <span className="text-emerald-400 font-sans font-medium">Cambio a entregar</span>
                    <span className="text-emerald-300 font-bold text-sm">{formatMXN(changeAmount)}</span>
                  </>
                )}
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={handleCheckout}
          disabled={!canCheckout}
          className="w-full py-3.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition active:scale-[0.99] cursor-pointer"
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>{submitting ? 'Registrando venta...' : 'Cobrar e Imprimir Ticket'}</span>
        </button>
      </div>
    </div>
  );
}

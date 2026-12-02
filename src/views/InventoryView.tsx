import React, { useMemo, useState } from 'react';
import {
  Database,
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { HardwareIcon } from '../components/HardwareIcon';
import { usePos } from '../context/PosContext';
import { exportInventoryToCsv, formatMXN } from '../lib/format';
import { inferIconForCategory, type ProductInput } from '../lib/validation';
import {
  PRODUCT_CATEGORIES,
  type Product,
  type ProductCategory,
  type ProductIconKey,
} from '../types/pos';

const ICON_OPTIONS: { value: ProductIconKey; label: string }[] = [
  { value: 'cpu', label: 'Procesador (CPU)' },
  { value: 'gpu', label: 'Tarjeta Gráfica (GPU)' },
  { value: 'ram', label: 'Memoria RAM' },
  { value: 'ssd', label: 'Almacenamiento SSD' },
  { value: 'motherboard', label: 'Tarjeta Madre' },
  { value: 'psu', label: 'Fuente / Gabinete' },
  { value: 'keyboard', label: 'Teclado' },
  { value: 'mouse', label: 'Mouse' },
  { value: 'monitor', label: 'Monitor' },
  { value: 'hardware', label: 'Hardware General' },
];

export function InventoryView() {
  const {
    products,
    settings,
    effectiveRole,
    isRealAdmin,
    saveProduct,
    deleteProduct,
    seedInitialCatalog,
    showToast,
  } = usePos();

  const canEdit = effectiveRole === 'admin' && isRealAdmin;

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'Todos' | ProductCategory>('Todos');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Form fields
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ProductCategory>('Procesadores');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('');
  const [minStock, setMinStock] = useState(String(settings.lowStockThreshold));
  const [iconKey, setIconKey] = useState<ProductIconKey>('cpu');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchCat = categoryFilter === 'Todos' || p.category === categoryFilter;
      const matchSearch = !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [products, search, categoryFilter]);

  const openCreateModal = () => {
    if (!canEdit) return;
    setEditingProduct(null);
    setSku('');
    setName('');
    setCategory('Procesadores');
    setPrice('');
    setStock('5');
    setMinStock(String(settings.lowStockThreshold));
    setIconKey('cpu');
    setModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    if (!canEdit) return;
    setEditingProduct(product);
    setSku(product.sku);
    setName(product.name);
    setCategory(product.category);
    setPrice(String(product.price));
    setStock(String(product.stock));
    setMinStock(String(product.minStock));
    setIconKey(product.iconKey);
    setModalOpen(true);
  };

  const handleCategoryChange = (nextCat: ProductCategory) => {
    setCategory(nextCat);
    if (!editingProduct) {
      setIconKey(inferIconForCategory(nextCat));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const input: ProductInput = {
        sku,
        name,
        category,
        price: parseFloat(price),
        stock: parseInt(stock, 10),
        minStock: parseInt(minStock, 10) || settings.lowStockThreshold,
        iconKey,
      };
      const ok = await saveProduct(input, editingProduct?.id);
      if (ok) {
        setModalOpen(false);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleExport = () => {
    if (filtered.length === 0) {
      showToast('No hay productos para exportar.', 'info');
      return;
    }
    exportInventoryToCsv(filtered);
    showToast('Inventario exportado en formato CSV', 'success');
  };

  return (
    <div className="space-y-6">
      {/* Header panel */}
      <div className="glass-panel rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">Inventario de hardware</h2>
          <p className="text-sm text-slate-400 mt-1">
            {canEdit
              ? 'Gestión de existencias, precios en MXN, alertas de stock mínimo y SKUs.'
              : 'Consulta en modo solo lectura · Contacta a un Administrador para modificar existencias o precios.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExport}
            className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 text-sm font-medium inline-flex items-center gap-2 transition cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>Exportar CSV</span>
          </button>

          {canEdit && products.length === 0 && (
            <button
              type="button"
              onClick={() => void seedInitialCatalog()}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-cyan-200 text-sm font-medium inline-flex items-center gap-2 transition cursor-pointer whitespace-nowrap"
            >
              <Database className="w-4 h-4" />
              <span>Cargar catálogo base</span>
            </button>
          )}

          {canEdit && (
            <button
              type="button"
              onClick={openCreateModal}
              className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-sm font-semibold inline-flex items-center gap-2 transition cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo producto</span>
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="glass-surface rounded-2xl p-4 flex flex-col lg:flex-row gap-3.5 lg:items-center justify-between">
        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrar por SKU o nombre..."
            className="w-full pl-10 pr-4 py-2 bg-slate-950/60 border border-white/10 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400/70 transition"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {(['Todos', ...PRODUCT_CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition cursor-pointer ${
                categoryFilter === cat
                  ? 'bg-cyan-500 text-slate-950 font-semibold'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* High-density data table */}
      <div className="glass-panel rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/10 text-xs text-slate-400 font-medium bg-white/[0.02]">
                <th className="py-3.5 px-4">SKU</th>
                <th className="py-3.5 px-4">Componente</th>
                <th className="py-3.5 px-4">Categoría</th>
                <th className="py-3.5 px-4 text-right">Precio ({settings.currency})</th>
                <th className="py-3.5 px-4 text-right">Existencias</th>
                <th className="py-3.5 px-4 text-right">Estado</th>
                {canEdit && <th className="py-3.5 px-4 text-right">Acciones</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={canEdit ? 7 : 6} className="py-12 px-4 text-center text-slate-400">
                    No hay componentes registrados con los filtros actuales.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => {
                  const threshold = p.minStock || settings.lowStockThreshold;
                  const statusLabel =
                    p.stock <= 0 ? 'Agotado' : p.stock <= threshold ? 'Stock bajo' : 'Disponible';
                  const statusColor =
                    p.stock <= 0
                      ? 'text-rose-400'
                      : p.stock <= threshold
                        ? 'text-amber-400'
                        : 'text-emerald-400';

                  return (
                    <tr key={p.id} className="hover:bg-white/[0.03] transition">
                      <td className="py-3.5 px-4 font-mono text-xs text-cyan-300 whitespace-nowrap">
                        {p.sku}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 text-cyan-400 flex items-center justify-center shrink-0">
                            <HardwareIcon iconKey={p.iconKey} className="w-4 h-4" />
                          </div>
                          <span className="font-medium text-white">{p.name}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-400 whitespace-nowrap">
                        {p.category}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-white whitespace-nowrap">
                        {formatMXN(p.price)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-200 whitespace-nowrap">
                        {p.stock} uds.
                      </td>
                      <td className={`py-3.5 px-4 text-right text-xs font-medium whitespace-nowrap ${statusColor}`}>
                        {statusLabel}
                      </td>
                      {canEdit && (
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          {confirmDeleteId === p.id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  void deleteProduct(p.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-rose-500 text-white text-xs font-semibold hover:bg-rose-400 cursor-pointer"
                              >
                                Eliminar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2.5 py-1 rounded-lg bg-white/10 text-slate-300 text-xs hover:bg-white/15 cursor-pointer"
                              >
                                Cancelar
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditModal(p)}
                                className="p-2 rounded-lg bg-white/5 hover:bg-cyan-500/20 text-slate-300 hover:text-cyan-300 transition cursor-pointer"
                                title="Editar producto"
                                aria-label={`Editar ${p.name}`}
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(p.id)}
                                className="p-2 rounded-lg bg-white/5 hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 transition cursor-pointer"
                                title="Eliminar producto"
                                aria-label={`Eliminar ${p.name}`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Product Modal */}
      {modalOpen && canEdit && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="glass-panel rounded-2xl p-6 w-full max-w-lg shadow-2xl space-y-5">
            <div className="flex items-center justify-between pb-3.5 border-b border-white/10">
              <h3 className="text-lg font-bold text-white">
                {editingProduct ? 'Editar componente' : 'Nuevo componente de hardware'}
              </h3>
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs text-slate-300 mb-1.5">SKU</label>
                  <input
                    type="text"
                    required
                    maxLength={40}
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    placeholder="GPU-RTX4070S"
                    className="w-full px-3.5 py-2.5 bg-slate-950/70 border border-white/15 rounded-xl font-mono text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1.5">Categoría</label>
                  <select
                    value={category}
                    onChange={(e) => handleCategoryChange(e.target.value as ProductCategory)}
                    className="w-full px-3.5 py-2.5 bg-slate-900 border border-white/15 rounded-xl text-sm text-white focus:outline-none focus:border-cyan-400"
                  >
                    {PRODUCT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1.5">Nombre del componente</label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="NVIDIA GeForce RTX 4070 Super 12GB"
                  className="w-full px-3.5 py-2.5 bg-slate-950/70 border border-white/15 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs text-slate-300 mb-1.5">
                    Precio ({settings.currency})
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="12500.00"
                    className="w-full px-3.5 py-2.5 bg-slate-950/70 border border-white/15 rounded-xl font-mono tabular-nums text-sm text-white focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1.5">Stock actual</label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="1"
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    placeholder="10"
                    className="w-full px-3.5 py-2.5 bg-slate-950/70 border border-white/15 rounded-xl font-mono tabular-nums text-sm text-white focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1.5">Stock mínimo</label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="1"
                    value={minStock}
                    onChange={(e) => setMinStock(e.target.value)}
                    placeholder="3"
                    className="w-full px-3.5 py-2.5 bg-slate-950/70 border border-white/15 rounded-xl font-mono tabular-nums text-sm text-white focus:outline-none focus:border-cyan-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1.5">Ícono de hardware</label>
                <select
                  value={iconKey}
                  onChange={(e) => setIconKey(e.target.value as ProductIconKey)}
                  className="w-full px-3.5 py-2.5 bg-slate-900 border border-white/15 rounded-xl text-sm text-white focus:outline-none focus:border-cyan-400"
                >
                  {ICON_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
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
                  {saving ? 'Guardando...' : editingProduct ? 'Guardar cambios' : 'Crear componente'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

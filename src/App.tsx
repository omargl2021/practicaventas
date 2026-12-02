import { useEffect, useState } from 'react';
import {
  BarChart3,
  Boxes,
  Cpu,
  Eye,
  LogOut,
  Receipt,
  Settings,
  ShoppingBag,
  Users,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginScreen } from './components/LoginScreen';
import { TicketModal } from './components/TicketModal';
import { ToastContainer } from './components/ToastContainer';
import { PosProvider, usePos } from './context/PosContext';
import { getInitials } from './lib/format';
import type { NavTab, SaleRecord } from './types/pos';
import { InventoryView } from './views/InventoryView';
import { PosView } from './views/PosView';
import { ReportsView } from './views/ReportsView';
import { SalesView } from './views/SalesView';
import { SettingsView } from './views/SettingsView';
import { StaffView } from './views/StaffView';

const NAV_ITEMS: { id: NavTab; label: string; Icon: typeof ShoppingBag; adminOnly?: boolean }[] = [
  { id: 'pos', label: 'Caja / POS', Icon: ShoppingBag },
  { id: 'inventory', label: 'Inventario', Icon: Boxes },
  { id: 'sales', label: 'Historial Ventas', Icon: Receipt },
  { id: 'staff', label: 'Personal', Icon: Users, adminOnly: true },
  { id: 'reports', label: 'Reportes & Corte', Icon: BarChart3, adminOnly: true },
  { id: 'settings', label: 'Ajustes', Icon: Settings, adminOnly: true },
];

const VIEW_TITLES: Record<NavTab, string> = {
  pos: 'Caja / Punto de Venta',
  inventory: 'Inventario de Hardware',
  sales: 'Historial de Ventas',
  staff: 'Gestión de Personal',
  reports: 'Reportes Financieros y Corte de Caja',
  settings: 'Ajustes de Tienda e IVA',
};

function PosShell() {
  const {
    authReady,
    profile,
    isRealAdmin,
    effectiveRole,
    previewAsSeller,
    setPreviewAsSeller,
    signOutUser,
    settings,
    toasts,
    dismissToast,
    showToast,
    fetchSaleItems,
  } = usePos();

  const [activeTab, setActiveTab] = useState<NavTab>('pos');
  const [ticketSale, setTicketSale] = useState<SaleRecord | null>(null);
  const [loadingTicketItems, setLoadingTicketItems] = useState(false);

  const isAdminView = effectiveRole === 'admin';

  // Ensure restricted tabs redirect back to POS when switching to seller view
  useEffect(() => {
    const currentItem = NAV_ITEMS.find((i) => i.id === activeTab);
    if (currentItem?.adminOnly && !isAdminView) {
      setActiveTab('pos');
    }
  }, [activeTab, isAdminView]);

  const handleSelectTab = (tab: NavTab) => {
    const item = NAV_ITEMS.find((i) => i.id === tab);
    if (item?.adminOnly && !isAdminView) {
      showToast('Acceso denegado: Se requieren permisos de Administrador.', 'error');
      return;
    }
    setActiveTab(tab);
  };

  const handleOpenExistingTicket = async (sale: SaleRecord) => {
    setTicketSale(sale);
    if (sale.items && sale.items.length > 0) return;
    setLoadingTicketItems(true);
    try {
      const items = await fetchSaleItems(sale.id);
      setTicketSale((prev) => (prev && prev.id === sale.id ? { ...prev, items } : prev));
    } finally {
      setLoadingTicketItems(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#070B14] flex items-center justify-center p-6">
        <div className="glass-panel rounded-2xl px-8 py-6 flex items-center gap-3 text-sm text-slate-300">
          <Cpu className="w-5 h-5 text-cyan-400 animate-pulse" />
          <span>Conectando con TechGlass POS...</span>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <>
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
        <LoginScreen />
      </>
    );
  }

  const visibleNav = NAV_ITEMS.filter((item) => !item.adminOnly || isAdminView);

  return (
    <div className="relative min-h-screen bg-[#070B14] text-slate-100 flex flex-col lg:flex-row overflow-x-hidden">
      {/* Subtle TechGlass atmospheric glow */}
      <div className="no-print pointer-events-none fixed -top-40 -left-32 w-[30rem] h-[30rem] rounded-full bg-cyan-500/10 blur-[120px] z-0" />
      <div className="no-print pointer-events-none fixed -bottom-40 -right-24 w-[32rem] h-[32rem] rounded-full bg-indigo-600/12 blur-[130px] z-0" />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      {/* Sidebar Navigation (256px desktop) */}
      <aside className="no-print relative z-10 w-full lg:w-64 bg-slate-950/75 backdrop-blur-xl border-b lg:border-b-0 lg:border-r border-white/10 flex flex-col justify-between p-4 shrink-0">
        <div className="space-y-6">
          {/* Brand */}
          <div className="flex items-center justify-between px-2 pt-1">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-cyan-500 to-indigo-600 flex items-center justify-center shadow-md shadow-cyan-500/20 shrink-0">
                <Cpu className="w-5 h-5 text-white" />
              </div>
              <span className="font-bold text-lg tracking-tight text-white whitespace-nowrap">
                TechGlass
              </span>
            </div>

            <button
              type="button"
              onClick={() => void signOutUser()}
              className="lg:hidden p-2 rounded-xl bg-rose-500/15 text-rose-300 border border-rose-500/25 cursor-pointer"
              aria-label="Cerrar sesión"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>

          {/* Active User Profile Summary */}
          <div className="px-2 py-3 border-y border-white/10 flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl border flex items-center justify-center font-bold text-xs shrink-0 ${
                isAdminView
                  ? 'bg-cyan-500/15 border-cyan-400/35 text-cyan-300'
                  : 'bg-amber-500/15 border-amber-400/35 text-amber-300'
              }`}
            >
              {getInitials(profile.displayName)}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">{profile.displayName}</p>
              <p className={`text-xs truncate ${isAdminView ? 'text-cyan-400' : 'text-amber-400'}`}>
                @{profile.username} · {isAdminView ? 'Admin' : 'Vendedor'}
              </p>
            </div>
          </div>

          {/* Navigation Menu */}
          <nav className="flex lg:flex-col gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            {visibleNav.map(({ id, label, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSelectTab(id)}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium whitespace-nowrap shrink-0 transition cursor-pointer ${
                    active
                      ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-400/30'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white border border-transparent'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Controls (Desktop) */}
        <div className="hidden lg:block space-y-2.5 pt-4 border-t border-white/10">
          {isRealAdmin && (
            <button
              type="button"
              onClick={() => setPreviewAsSeller(!previewAsSeller)}
              className={`w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-medium border transition cursor-pointer whitespace-nowrap ${
                previewAsSeller
                  ? 'bg-amber-500/15 border-amber-400/35 text-amber-300'
                  : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-300'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{previewAsSeller ? 'Salir de vista Vendedor' : 'Probar vista Vendedor'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void signOutUser()}
            className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/25 text-sm font-medium transition cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="relative z-10 flex-1 flex flex-col min-w-0">
        {/* Clean Single-Row Top Header */}
        <header className="no-print h-16 px-6 border-b border-white/10 bg-slate-950/40 backdrop-blur-md flex items-center justify-between gap-6 shrink-0">
          <div className="flex items-center gap-2 text-sm min-w-0">
            <span className="text-slate-500 hidden sm:inline whitespace-nowrap">
              {settings.storeName}
            </span>
            <span className="text-slate-600 hidden sm:inline">/</span>
            <h1 className="font-semibold text-white truncate">{VIEW_TITLES[activeTab]}</h1>
          </div>

          <div className="flex items-center gap-4 text-xs text-slate-400 shrink-0 font-mono tabular-nums">
            <span className="hidden md:inline whitespace-nowrap">
              {settings.currency} · IVA {settings.taxRate}%
            </span>
            {isRealAdmin && previewAsSeller && (
              <button
                type="button"
                onClick={() => setPreviewAsSeller(false)}
                className="font-sans px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-400/35 text-amber-300 hover:bg-amber-500/25 text-xs font-medium cursor-pointer whitespace-nowrap"
              >
                Volver a Admin
              </button>
            )}
          </div>
        </header>

        {/* Active View Canvas */}
        <main className="flex-1 p-4 md:p-6 lg:p-8 overflow-y-auto">
          <div className="max-w-[1440px] mx-auto">
            {activeTab === 'pos' && <PosView onSaleCompleted={(sale) => setTicketSale(sale)} />}
            {activeTab === 'inventory' && <InventoryView />}
            {activeTab === 'sales' && <SalesView onOpenTicket={handleOpenExistingTicket} />}
            {activeTab === 'staff' && isAdminView && <StaffView />}
            {activeTab === 'reports' && isAdminView && <ReportsView />}
            {activeTab === 'settings' && isAdminView && <SettingsView />}
          </div>
        </main>
      </div>

      {/* Printable Thermal Ticket Modal */}
      <TicketModal
        sale={ticketSale}
        settings={settings}
        loadingItems={loadingTicketItems}
        onClose={() => setTicketSale(null)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PosProvider>
        <PosShell />
      </PosProvider>
    </ErrorBoundary>
  );
}

import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { apiRequest, ApiError } from '../lib/api';
import { generateSafeId, validateProductInput, validateStaffCreationInput, type ProductInput } from '../lib/validation';
import {
  DEFAULT_STORE_SETTINGS,
  type CartItem,
  type CashCutRecord,
  type PaymentMethod,
  type Product,
  type SaleItem,
  type SaleRecord,
  type ShiftType,
  type StoreSettings,
  type ToastMessage,
  type UserProfile,
  type UserRole,
} from '../types/pos';

export interface AuthActionResult {
  ok: boolean;
  error?: string;
}

export interface CreatedStaffResult {
  ok: boolean;
  username?: string;
  password?: string;
  displayName?: string;
  role?: UserRole;
  error?: string;
}

interface PosStateResponse {
  settings: StoreSettings;
  products: Product[];
  sales: SaleRecord[];
  staff: UserProfile[];
  cashCuts: CashCutRecord[];
}

interface PosContextValue {
  authReady: boolean;
  profile: UserProfile | null;
  isRealAdmin: boolean;
  effectiveRole: UserRole;
  previewAsSeller: boolean;
  setPreviewAsSeller: (val: boolean) => void;
  signInWithCredentials: (username: string, password: string) => Promise<AuthActionResult>;
  signOutUser: () => Promise<void>;
  refreshData: () => Promise<void>;
  loadingData: boolean;
  products: Product[];
  sales: SaleRecord[];
  cashCuts: CashCutRecord[];
  staff: UserProfile[];
  settings: StoreSettings;
  toasts: ToastMessage[];
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  dismissToast: (id: string) => void;
  seedInitialCatalog: () => Promise<void>;
  saveProduct: (input: ProductInput, existingId?: string) => Promise<boolean>;
  deleteProduct: (productId: string) => Promise<void>;
  completeSale: (params: {
    cart: CartItem[];
    customerName: string;
    paymentMethod: PaymentMethod;
    amountReceived: number;
  }) => Promise<SaleRecord | null>;
  fetchSaleItems: (saleId: string) => Promise<SaleItem[]>;
  createStaffAccount: (input: {
    displayName: string;
    username: string;
    password: string;
    role: UserRole;
    shift: ShiftType;
  }) => Promise<CreatedStaffResult>;
  updateStaffRole: (targetUid: string, newRole: UserRole) => Promise<void>;
  toggleStaffActive: (targetUid: string, active: boolean) => Promise<void>;
  recordCashCut: (params: {
    periodLabel: string;
    salesCount: number;
    totalEfectivo: number;
    totalTarjeta: number;
    totalTransferencia: number;
    grossTotal: number;
    expectedCash: number;
    countedCash: number;
    notes: string;
  }) => Promise<boolean>;
  saveStoreSettings: (next: Omit<StoreSettings, 'updatedByUid' | 'updatedAt'>) => Promise<boolean>;
}

const PosContext = createContext<PosContextValue | null>(null);

export function PosProvider({ children }: { children: React.ReactNode }) {
  // Session token kept strictly in React memory (never persisted in localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [previewAsSeller, setPreviewAsSeller] = useState(false);
  const [loadingData, setLoadingData] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [sales, setSales] = useState<SaleRecord[]>([]);
  const [cashCuts, setCashCuts] = useState<CashCutRecord[]>([]);
  const [staff, setStaff] = useState<UserProfile[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const isRealAdmin = profile?.role === 'admin';

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = generateSafeId('toast');
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const clearSessionState = useCallback(() => {
    setToken(null);
    setProfile(null);
    setPreviewAsSeller(false);
    setProducts([]);
    setSales([]);
    setCashCuts([]);
    setStaff([]);
    setSettings(DEFAULT_STORE_SETTINGS);
  }, []);

  const handleApiFailure = useCallback(
    (err: unknown, fallbackMessage: string) => {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          clearSessionState();
        }
        showToast(err.message, 'error');
        return err.message;
      }
      showToast(fallbackMessage, 'error');
      return fallbackMessage;
    },
    [clearSessionState, showToast]
  );

  const loadStateWithToken = useCallback(
    async (activeToken: string) => {
      setLoadingData(true);
      try {
        const data = await apiRequest<PosStateResponse>('/api/pos/state', {
          token: activeToken,
        });
        setSettings(data.settings ?? DEFAULT_STORE_SETTINGS);
        setProducts(data.products ?? []);
        setSales(data.sales ?? []);
        setStaff(data.staff ?? []);
        setCashCuts(data.cashCuts ?? []);
      } catch (err) {
        handleApiFailure(err, 'No se pudo cargar la información de SQLite.');
      } finally {
        setLoadingData(false);
      }
    },
    [handleApiFailure]
  );

  const refreshData = useCallback(async () => {
    if (!token) return;
    await loadStateWithToken(token);
  }, [token, loadStateWithToken]);

  const effectiveRole: UserRole = useMemo(() => {
    if (!profile) return 'vendedor';
    if (isRealAdmin && previewAsSeller) return 'vendedor';
    return profile.role;
  }, [profile, isRealAdmin, previewAsSeller]);

  const signInWithCredentials = useCallback(
    async (username: string, password: string): Promise<AuthActionResult> => {
      try {
        const res = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/login', {
          method: 'POST',
          body: { username, password },
        });
        setToken(res.token);
        setProfile(res.user);
        setPreviewAsSeller(false);
        await loadStateWithToken(res.token);
        showToast(`Bienvenido, ${res.user.displayName}`, 'success');
        return { ok: true };
      } catch (err) {
        const msg = handleApiFailure(err, 'Usuario o contraseña incorrectos.');
        return { ok: false, error: msg };
      }
    },
    [handleApiFailure, loadStateWithToken, showToast]
  );

  const signOutUser = useCallback(async () => {
    const activeToken = token;
    clearSessionState();
    if (activeToken) {
      try {
        await apiRequest('/api/auth/logout', { method: 'POST', token: activeToken });
      } catch {
        // Session already cleared locally
      }
    }
    showToast('Sesión cerrada correctamente', 'info');
  }, [token, clearSessionState, showToast]);

  const seedInitialCatalog = useCallback(async () => {
    if (!token || !isRealAdmin) {
      showToast('Solo un Administrador puede cargar el catálogo inicial.', 'error');
      return;
    }
    try {
      const res = await apiRequest<{ inserted: number; products: Product[] }>('/api/products/seed', {
        method: 'POST',
        token,
      });
      setProducts(res.products);
      showToast(`Catálogo inicial cargado (${res.inserted} componentes agregados)`, 'success');
    } catch (err) {
      handleApiFailure(err, 'No se pudo cargar el catálogo inicial.');
    }
  }, [token, isRealAdmin, handleApiFailure, showToast]);

  const saveProduct = useCallback(
    async (input: ProductInput, existingId?: string): Promise<boolean> => {
      if (!token || !isRealAdmin) {
        showToast('Permisos de Administrador requeridos.', 'error');
        return false;
      }
      const check = validateProductInput(input);
      if (!check.valid || !check.sanitized) {
        showToast(check.error || 'Datos de producto inválidos.', 'error');
        return false;
      }
      try {
        if (existingId) {
          const res = await apiRequest<{ product: Product }>(`/api/products/${existingId}`, {
            method: 'PUT',
            token,
            body: check.sanitized,
          });
          setProducts((prev) =>
            prev
              .map((p) => (p.id === existingId ? res.product : p))
              .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name))
          );
          showToast('Componente actualizado en inventario', 'success');
        } else {
          const res = await apiRequest<{ product: Product }>('/api/products', {
            method: 'POST',
            token,
            body: check.sanitized,
          });
          setProducts((prev) =>
            [...prev, res.product].sort(
              (a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name)
            )
          );
          showToast('Nuevo componente agregado al inventario', 'success');
        }
        return true;
      } catch (err) {
        handleApiFailure(err, 'No se pudo guardar el producto.');
        return false;
      }
    },
    [token, isRealAdmin, handleApiFailure, showToast]
  );

  const deleteProduct = useCallback(
    async (productId: string) => {
      if (!token || !isRealAdmin) {
        showToast('Permisos de Administrador requeridos.', 'error');
        return;
      }
      try {
        await apiRequest(`/api/products/${productId}`, { method: 'DELETE', token });
        setProducts((prev) => prev.filter((p) => p.id !== productId));
        showToast('Componente eliminado del catálogo', 'info');
      } catch (err) {
        handleApiFailure(err, 'No se pudo eliminar el componente.');
      }
    },
    [token, isRealAdmin, handleApiFailure, showToast]
  );

  const completeSale = useCallback(
    async (params: {
      cart: CartItem[];
      customerName: string;
      paymentMethod: PaymentMethod;
      amountReceived: number;
    }): Promise<SaleRecord | null> => {
      if (!token) return null;
      if (params.cart.length === 0) {
        showToast('Agrega al menos un componente al carrito.', 'error');
        return null;
      }
      try {
        const res = await apiRequest<{ sale: SaleRecord }>('/api/sales', {
          method: 'POST',
          token,
          body: {
            items: params.cart.map((i) => ({ productId: i.productId, qty: i.qty })),
            customerName: params.customerName,
            paymentMethod: params.paymentMethod,
            amountReceived: params.amountReceived,
          },
        });
        // Refresh live products & sales from SQLite
        await loadStateWithToken(token);
        showToast(`Venta ${res.sale.folio} registrada con éxito`, 'success');
        return res.sale;
      } catch (err) {
        handleApiFailure(err, 'No se pudo completar la venta.');
        return null;
      }
    },
    [token, loadStateWithToken, handleApiFailure, showToast]
  );

  const fetchSaleItems = useCallback(
    async (saleId: string): Promise<SaleItem[]> => {
      if (!token) return [];
      try {
        const res = await apiRequest<{ items: SaleItem[] }>(`/api/sales/${saleId}/items`, {
          token,
        });
        return res.items;
      } catch (err) {
        handleApiFailure(err, 'No se pudieron cargar las partidas del ticket.');
        return [];
      }
    },
    [token, handleApiFailure]
  );

  const createStaffAccount = useCallback(
    async (input: {
      displayName: string;
      username: string;
      password: string;
      role: UserRole;
      shift: ShiftType;
    }): Promise<CreatedStaffResult> => {
      if (!token || !isRealAdmin) {
        showToast('Solo un Administrador puede crear cuentas de personal.', 'error');
        return { ok: false, error: 'Permisos de Administrador requeridos.' };
      }
      const check = validateStaffCreationInput(input);
      if (!check.valid || !check.username || !check.displayName) {
        showToast(check.error || 'Datos de empleado inválidos.', 'error');
        return { ok: false, error: check.error };
      }
      try {
        const res = await apiRequest<{ user: UserProfile }>('/api/staff', {
          method: 'POST',
          token,
          body: {
            displayName: check.displayName,
            username: check.username,
            password: input.password,
            role: input.role,
            shift: input.shift,
          },
        });
        setStaff((prev) =>
          [...prev, res.user].sort((a, b) =>
            a.role === b.role
              ? a.displayName.localeCompare(b.displayName)
              : a.role === 'admin'
                ? -1
                : 1
          )
        );
        showToast(`Usuario @${res.user.username} creado en SQLite`, 'success');
        return {
          ok: true,
          username: res.user.username,
          password: input.password,
          displayName: res.user.displayName,
          role: res.user.role,
        };
      } catch (err) {
        const msg = handleApiFailure(err, 'No se pudo crear el empleado.');
        return { ok: false, error: msg };
      }
    },
    [token, isRealAdmin, handleApiFailure, showToast]
  );

  const updateStaffRole = useCallback(
    async (targetUid: string, newRole: UserRole) => {
      if (!token || !isRealAdmin) return;
      try {
        const res = await apiRequest<{ user: UserProfile }>(`/api/staff/${targetUid}`, {
          method: 'PATCH',
          token,
          body: { role: newRole },
        });
        setStaff((prev) => prev.map((u) => (u.uid === targetUid ? res.user : u)));
        showToast(
          newRole === 'admin' ? 'Usuario promovido a Administrador' : 'Rol cambiado a Vendedor',
          'success'
        );
      } catch (err) {
        handleApiFailure(err, 'No se pudo actualizar el rol.');
      }
    },
    [token, isRealAdmin, handleApiFailure, showToast]
  );

  const toggleStaffActive = useCallback(
    async (targetUid: string, active: boolean) => {
      if (!token || !isRealAdmin) return;
      try {
        const res = await apiRequest<{ user: UserProfile }>(`/api/staff/${targetUid}`, {
          method: 'PATCH',
          token,
          body: { active },
        });
        setStaff((prev) => prev.map((u) => (u.uid === targetUid ? res.user : u)));
        showToast(active ? 'Colaborador reactivado' : 'Colaborador suspendido', 'info');
      } catch (err) {
        handleApiFailure(err, 'No se pudo actualizar el estado del colaborador.');
      }
    },
    [token, isRealAdmin, handleApiFailure, showToast]
  );

  const recordCashCut = useCallback(
    async (params: {
      periodLabel: string;
      salesCount: number;
      totalEfectivo: number;
      totalTarjeta: number;
      totalTransferencia: number;
      grossTotal: number;
      expectedCash: number;
      countedCash: number;
      notes: string;
    }): Promise<boolean> => {
      if (!token || !isRealAdmin) {
        showToast('Solo un Administrador puede registrar cortes de caja.', 'error');
        return false;
      }
      try {
        const res = await apiRequest<{ cashCut: CashCutRecord }>('/api/cash-cuts', {
          method: 'POST',
          token,
          body: {
            periodLabel: params.periodLabel,
            countedCash: params.countedCash,
            notes: params.notes,
          },
        });
        setCashCuts((prev) => [res.cashCut, ...prev]);
        showToast('Corte de caja guardado en SQLite', 'success');
        return true;
      } catch (err) {
        handleApiFailure(err, 'No se pudo registrar el corte de caja.');
        return false;
      }
    },
    [token, isRealAdmin, handleApiFailure, showToast]
  );

  const saveStoreSettings = useCallback(
    async (next: Omit<StoreSettings, 'updatedByUid' | 'updatedAt'>): Promise<boolean> => {
      if (!token || !isRealAdmin) {
        showToast('Solo un Administrador puede modificar ajustes de tienda.', 'error');
        return false;
      }
      try {
        const res = await apiRequest<{ settings: StoreSettings }>('/api/settings', {
          method: 'PUT',
          token,
          body: next,
        });
        setSettings(res.settings);
        showToast('Ajustes de tienda e IVA actualizados', 'success');
        return true;
      } catch (err) {
        handleApiFailure(err, 'No se pudieron guardar los ajustes.');
        return false;
      }
    },
    [token, isRealAdmin, handleApiFailure, showToast]
  );

  const value: PosContextValue = {
    authReady: true,
    profile,
    isRealAdmin,
    effectiveRole,
    previewAsSeller,
    setPreviewAsSeller,
    signInWithCredentials,
    signOutUser,
    refreshData,
    loadingData,
    products,
    sales,
    cashCuts,
    staff,
    settings,
    toasts,
    showToast,
    dismissToast,
    seedInitialCatalog,
    saveProduct,
    deleteProduct,
    completeSale,
    fetchSaleItems,
    createStaffAccount,
    updateStaffRole,
    toggleStaffActive,
    recordCashCut,
    saveStoreSettings,
  };

  return <PosContext.Provider value={value}>{children}</PosContext.Provider>;
}

export function usePos(): PosContextValue {
  const ctx = useContext(PosContext);
  if (!ctx) {
    throw new Error('usePos debe usarse dentro de PosProvider');
  }
  return ctx;
}

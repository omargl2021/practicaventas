import type { ProductCategory, ProductIconKey } from '../types/pos';

export interface SeedProduct {
  id: string;
  sku: string;
  name: string;
  category: ProductCategory;
  price: number;
  stock: number;
  minStock: number;
  iconKey: ProductIconKey;
}

export const INITIAL_HARDWARE_CATALOG: SeedProduct[] = [
  {
    id: 'prod_cpu_r7_7800x3d',
    sku: 'CPU-R7-7800X3D',
    name: 'AMD Ryzen 7 7800X3D 4.2GHz AM5',
    category: 'Procesadores',
    price: 8490,
    stock: 8,
    minStock: 3,
    iconKey: 'cpu',
  },
  {
    id: 'prod_cpu_i7_14700k',
    sku: 'CPU-I7-14700K',
    name: 'Intel Core i7-14700K 20-Core LGA1700',
    category: 'Procesadores',
    price: 8950,
    stock: 5,
    minStock: 3,
    iconKey: 'cpu',
  },
  {
    id: 'prod_gpu_rtx4070s',
    sku: 'GPU-RTX4070S',
    name: 'ASUS Dual GeForce RTX 4070 Super 12GB',
    category: 'Tarjetas Gráficas',
    price: 13800,
    stock: 4,
    minStock: 2,
    iconKey: 'gpu',
  },
  {
    id: 'prod_gpu_rx7800xt',
    sku: 'GPU-RX7800XT',
    name: 'Sapphire Pulse AMD Radeon RX 7800 XT 16GB',
    category: 'Tarjetas Gráficas',
    price: 11400,
    stock: 3,
    minStock: 3,
    iconKey: 'gpu',
  },
  {
    id: 'prod_ram_ddr5_32g',
    sku: 'RAM-DDR5-32G',
    name: 'Corsair Vengeance RGB 32GB (2x16GB) DDR5 6000MHz',
    category: 'Memoria & Almacenamiento',
    price: 2450,
    stock: 15,
    minStock: 4,
    iconKey: 'ram',
  },
  {
    id: 'prod_ssd_nvme_2tb',
    sku: 'SSD-NVME-2TB',
    name: 'Samsung 990 PRO 2TB M.2 NVMe PCIe 4.0',
    category: 'Memoria & Almacenamiento',
    price: 3690,
    stock: 12,
    minStock: 4,
    iconKey: 'ssd',
  },
  {
    id: 'prod_mb_b650_tomahawk',
    sku: 'MB-MSI-B650',
    name: 'MSI MAG B650 Tomahawk WiFi AM5 ATX',
    category: 'Tarjetas Madre',
    price: 4650,
    stock: 6,
    minStock: 2,
    iconKey: 'motherboard',
  },
  {
    id: 'prod_psu_rm850e',
    sku: 'PSU-COR-850W',
    name: 'Corsair RM850e 850W 80+ Gold Modular ATX 3.0',
    category: 'Fuentes & Gabinetes',
    price: 2790,
    stock: 9,
    minStock: 3,
    iconKey: 'psu',
  },
  {
    id: 'prod_per_key_gpro',
    sku: 'PER-KEY-GPRO',
    name: 'Teclado Mecánico Logitech G Pro X TKL',
    category: 'Periféricos',
    price: 2890,
    stock: 7,
    minStock: 3,
    iconKey: 'keyboard',
  },
  {
    id: 'prod_per_mou_viper',
    sku: 'PER-MOU-VIPER',
    name: 'Mouse Razer Viper V3 Pro Wireless 8K',
    category: 'Periféricos',
    price: 3150,
    stock: 2,
    minStock: 3,
    iconKey: 'mouse',
  },
];

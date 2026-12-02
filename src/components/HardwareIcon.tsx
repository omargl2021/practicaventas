import {
  CircuitBoard,
  Cpu,
  HardDrive,
  Keyboard,
  MemoryStick,
  Monitor,
  Mouse,
  Package,
  Zap,
} from 'lucide-react';
import type { ProductIconKey } from '../types/pos';

interface HardwareIconProps {
  iconKey: ProductIconKey | string;
  className?: string;
}

export function HardwareIcon({ iconKey, className = 'w-5 h-5' }: HardwareIconProps) {
  switch (iconKey) {
    case 'cpu':
      return <Cpu className={className} />;
    case 'gpu':
    case 'monitor':
      return <Monitor className={className} />;
    case 'ram':
      return <MemoryStick className={className} />;
    case 'ssd':
      return <HardDrive className={className} />;
    case 'keyboard':
      return <Keyboard className={className} />;
    case 'mouse':
      return <Mouse className={className} />;
    case 'motherboard':
      return <CircuitBoard className={className} />;
    case 'psu':
      return <Zap className={className} />;
    default:
      return <Package className={className} />;
  }
}

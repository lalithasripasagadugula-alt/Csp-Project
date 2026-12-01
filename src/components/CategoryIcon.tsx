import { AlertTriangle, Construction, Droplets, Lightbulb, Trash2 } from 'lucide-react';
import type { CategoryKey } from '../types.ts';

export function CategoryIcon({
  category,
  className = 'w-5 h-5',
}: {
  category: CategoryKey;
  className?: string;
}) {
  switch (category) {
    case 'DRAINAGE':
      return <Droplets className={className} aria-hidden="true" />;
    case 'ROAD':
      return <Construction className={className} aria-hidden="true" />;
    case 'WASTE':
      return <Trash2 className={className} aria-hidden="true" />;
    case 'STREET_LIGHT':
      return <Lightbulb className={className} aria-hidden="true" />;
    case 'OTHER':
    default:
      return <AlertTriangle className={className} aria-hidden="true" />;
  }
}

export function getCategoryStyle(category: CategoryKey) {
  switch (category) {
    case 'DRAINAGE':
      return {
        bg: 'bg-sky-50',
        text: 'text-sky-700',
        border: 'border-sky-200',
        pinColor: '#0284c7',
      };
    case 'ROAD':
      return {
        bg: 'bg-amber-50',
        text: 'text-amber-700',
        border: 'border-amber-200',
        pinColor: '#d97706',
      };
    case 'WASTE':
      return {
        bg: 'bg-emerald-50',
        text: 'text-emerald-700',
        border: 'border-emerald-200',
        pinColor: '#059669',
      };
    case 'STREET_LIGHT':
      return {
        bg: 'bg-indigo-50',
        text: 'text-indigo-700',
        border: 'border-indigo-200',
        pinColor: '#4f46e5',
      };
    case 'OTHER':
    default:
      return {
        bg: 'bg-slate-100',
        text: 'text-slate-700',
        border: 'border-slate-200',
        pinColor: '#475569',
      };
  }
}

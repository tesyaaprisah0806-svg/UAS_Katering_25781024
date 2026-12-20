import React from 'react';
import {
  CircleDashed,
  Flame,
  Truck,
  XCircle,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { KATEGORI_LABEL } from '../lib/api';

const STATUS_CFG = {
  baru: { label: 'Baru', cls: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]', Icon: CircleDashed },
  dimasak: { label: 'Dimasak', cls: 'bg-[#FFEDD5] text-[#9A3412] border-[#FDBA74]', Icon: Flame },
  dikirim: { label: 'Dikirim', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200', Icon: Truck },
  batal: { label: 'Batal', cls: 'bg-rose-50 text-rose-800 border-rose-200', Icon: XCircle },
};

export function OrderStatusBadge({ status }) {
  const cfg = STATUS_CFG[status] || STATUS_CFG.baru;
  const Icon = cfg.Icon;
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cfg.cls}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {cfg.label}
    </span>
  );
}

export function KategoriBadge({ kategori }) {
  return (
    <span className="inline-flex items-center whitespace-nowrap rounded-full border border-[#E7DDD0] bg-[#FAF6F0] px-2.5 py-0.5 text-xs font-semibold text-[#57534E]">
      {KATEGORI_LABEL[kategori] || kategori}
    </span>
  );
}

export function AlergenBadges({ alergenList }) {
  if (!alergenList || alergenList.length === 0) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#15803D]">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        Bebas alergen umum
      </span>
    );
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#B91C1C]" aria-hidden="true" />
      <span className="text-xs font-semibold text-[#991B1B]">
        Alergen: {alergenList.join(', ')}
      </span>
    </span>
  );
}

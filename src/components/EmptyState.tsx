import type { ReactNode } from 'react';
import { Activity } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
  compact?: boolean;
}

export function EmptyState({ title, description, action, compact = false }: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center rounded-xl border border-slate-800/80 bg-[#0A1222]/60 ${
        compact ? 'px-5 py-8' : 'px-6 py-14'
      }`}
    >
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg border border-slate-800 bg-[#0E172A] text-sky-400">
        <Activity className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="text-sm font-semibold text-slate-100">{title}</h3>
      <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-400">{description}</p>
      {action ? <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">{action}</div> : null}
    </div>
  );
}

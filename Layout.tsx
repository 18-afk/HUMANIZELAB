import type { ReactNode } from 'react';

/** Espacio de trabajo: área central amplia + panel de análisis a la derecha. */
export function Workspace({ title, description, icon, badges, main, side }: { title: string; description: string; icon?: ReactNode; badges?: ReactNode; main: ReactNode; side?: ReactNode }) {
  return (
    <div className="mx-auto max-w-[1500px] px-4 py-5 lg:px-6">
      <div className="mb-4 flex flex-wrap items-start gap-3">
        {icon && <div className="rounded-xl bg-gradient-to-br from-electric-500 to-violet-500 p-2 text-white shadow-sm">{icon}</div>}
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-semibold text-navy-900">{title}</h1>
          <p className="mt-0.5 max-w-3xl text-sm text-slate-500">{description}</p>
        </div>
        {badges && <div className="flex flex-wrap gap-1">{badges}</div>}
      </div>
      <div className={`grid gap-4 ${side ? 'xl:grid-cols-[minmax(0,1fr)_380px]' : ''}`}>
        <div className="min-w-0 space-y-4">{main}</div>
        {side && (
          <aside aria-label="Panel de análisis" className="min-w-0 space-y-4 xl:sticky xl:top-20 xl:max-h-[calc(100vh-6rem)] xl:overflow-auto xl:pb-4">
            {side}
          </aside>
        )}
      </div>
    </div>
  );
}

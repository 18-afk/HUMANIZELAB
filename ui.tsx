import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Loader2, Sparkles, Cpu, Info } from 'lucide-react';
import { useApp } from '../store';

type Variant = 'primary' | 'secondary' | 'ghost' | 'ai' | 'danger' | 'success';
const VARIANTS: Record<Variant, string> = {
  primary: 'bg-navy-800 text-white hover:bg-navy-700 shadow-sm',
  ai: 'bg-gradient-to-r from-electric-500 to-violet-500 text-white hover:from-electric-600 hover:to-violet-600 shadow-sm',
  secondary: 'bg-white text-navy-800 border border-slate-200 hover:border-electric-500 hover:text-electric-600',
  ghost: 'text-slate-600 hover:bg-slate-100 hover:text-navy-800',
  danger: 'bg-white text-rose-600 border border-rose-200 hover:bg-rose-50',
  success: 'bg-emerald-600 text-white hover:bg-emerald-700',
};

export function Button({ variant = 'secondary', loading, icon, children, className = '', size = 'md', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; loading?: boolean; icon?: ReactNode; size?: 'sm' | 'md' }) {
  return (
    <button
      {...rest}
      disabled={rest.disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-electric-500 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50 ${size === 'sm' ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-sm'} ${VARIANTS[variant]} ${className}`}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  );
}

export function Card({ title, subtitle, actions, children, className = '' }: { title?: ReactNode; subtitle?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-slate-200/80 bg-white shadow-card ${className}`}>
      {(title || actions) && (
        <header className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 px-4 py-3">
          <div>
            {title && <h2 className="text-sm font-semibold text-navy-900">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

export function Badge({ children, tone = 'slate' }: { children: ReactNode; tone?: 'slate' | 'blue' | 'violet' | 'green' | 'amber' | 'red' }) {
  const t = {
    slate: 'bg-slate-100 text-slate-700', blue: 'bg-electric-50 text-electric-700', violet: 'bg-violet-50 text-violet-700',
    green: 'bg-emerald-50 text-emerald-700', amber: 'bg-amber-50 text-amber-800', red: 'bg-rose-50 text-rose-700',
  }[tone];
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${t}`}>{children}</span>;
}

/** Etiqueta que indica si una función es local o requiere la API. */
export function Engine({ kind }: { kind: 'local' | 'ia' }) {
  return kind === 'local' ? (
    <Badge tone="green"><Cpu className="h-3 w-3" aria-hidden />Local</Badge>
  ) : (
    <Badge tone="violet"><Sparkles className="h-3 w-3" aria-hidden />Requiere IA</Badge>
  );
}

export function AINotice() {
  const { status } = useApp();
  if (!status || status.ai) return null;
  return (
    <div className="flex gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
      <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <p>
        La IA no está configurada en el servidor, por lo que las funciones marcadas como <b>Requiere IA</b> están desactivadas.
        Las herramientas <b>Locales</b> funcionan con normalidad. Para activarla, agrega <code>ANTHROPIC_API_KEY</code> en el archivo <code>.env</code> y reinicia.
      </p>
    </div>
  );
}

export function Hint({ children }: { children: ReactNode }) {
  return <p className="flex gap-2 text-xs leading-relaxed text-slate-500"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-electric-500" aria-hidden />{children}</p>;
}

export function Empty({ icon, title, children }: { icon?: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
      {icon && <div className="text-slate-300">{icon}</div>}
      <p className="text-sm font-medium text-slate-600">{title}</p>
      {children && <div className="max-w-xs text-xs text-slate-500">{children}</div>}
    </div>
  );
}

export function Chips<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; hint?: string }[]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={value === o.value}
          title={o.hint}
          onClick={() => onChange(o.value)}
          className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${value === o.value ? 'border-electric-500 bg-electric-50 text-electric-700' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function ErrorBox({ error }: { error: string | null }) {
  if (!error) return null;
  return <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>;
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="rounded-xl bg-slate-50 px-3 py-2" title={hint}>
      <div className="text-[11px] uppercase tracking-wide text-slate-500">{label}</div>
      <div className="text-lg font-semibold text-navy-900">{value}</div>
    </div>
  );
}

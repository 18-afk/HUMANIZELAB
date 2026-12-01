import { Home, Feather, PenLine, SpellCheck, Link2, Repeat, FlaskConical, BookOpen, FileStack, GitCompare, UserRound } from 'lucide-react';
import type { ReactNode } from 'react';

export type PageId = 'inicio' | 'humanizar' | 'mejorar' | 'corrector' | 'coherencia' | 'repeticiones' | 'cientifica' | 'referencias' | 'documentos' | 'comparar' | 'estilo';

export const NAV: { id: PageId; label: string; icon: ReactNode; group: 'main' | 'more' }[] = [
  { id: 'inicio', label: 'Inicio', icon: <Home className="h-4 w-4" />, group: 'main' },
  { id: 'humanizar', label: 'Humanizador', icon: <Feather className="h-4 w-4" />, group: 'main' },
  { id: 'corrector', label: 'Corrector', icon: <SpellCheck className="h-4 w-4" />, group: 'main' },
  { id: 'coherencia', label: 'Coherencia', icon: <Link2 className="h-4 w-4" />, group: 'main' },
  { id: 'cientifica', label: 'Revisión científica', icon: <FlaskConical className="h-4 w-4" />, group: 'main' },
  { id: 'referencias', label: 'Referencias', icon: <BookOpen className="h-4 w-4" />, group: 'main' },
  { id: 'documentos', label: 'Documentos', icon: <FileStack className="h-4 w-4" />, group: 'main' },
  { id: 'estilo', label: 'Mi estilo', icon: <UserRound className="h-4 w-4" />, group: 'main' },
  { id: 'mejorar', label: 'Mejorar redacción', icon: <PenLine className="h-4 w-4" />, group: 'more' },
  { id: 'repeticiones', label: 'Repeticiones', icon: <Repeat className="h-4 w-4" />, group: 'more' },
  { id: 'comparar', label: 'Comparar versiones', icon: <GitCompare className="h-4 w-4" />, group: 'more' },
];

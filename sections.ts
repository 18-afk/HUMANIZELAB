// Detección de secciones académicas por títulos. No asume una estructura fija.
export interface Section { id: string; title: string; kind: string; level: number; start: number; end: number; headingEnd: number }

const KINDS: [string, RegExp][] = [
  ['Resumen', /^(resumen|abstract|síntesis)\b/i],
  ['Introducción', /^(introducción|introduccion)\b/i],
  ['Planteamiento del problema', /^(planteamiento del problema|problema de investigación|descripción del problema|formulación del problema)/i],
  ['Justificación', /^(justificación|justificacion|importancia del estudio)/i],
  ['Hipótesis', /^(hipótesis|hipotesis)/i],
  ['Objetivos', /^(objetivos?|objetivo general|objetivos específicos)/i],
  ['Marco teórico', /^(marco teórico|marco teorico|marco conceptual|antecedentes|revisión de la literatura|estado del arte|fundamentación teórica)/i],
  ['Metodología', /^(metodología|metodologia|materiales y métodos|método|metodo|diseño metodológico|procedimiento)/i],
  ['Resultados', /^(resultados)/i],
  ['Discusión', /^(discusión|discusion|análisis de resultados|resultados y discusión)/i],
  ['Conclusiones', /^(conclusiones?|consideraciones finales|recomendaciones)/i],
  ['Referencias bibliográficas', /^(referencias|bibliografía|bibliografia|literatura citada|obras citadas)/i],
  ['Anexos', /^(anexos?|apéndices?)/i],
  ['Agradecimientos', /^(agradecimientos|dedicatoria)/i],
];

function headingInfo(line: string): { title: string; level: number } | null {
  const t = line.trim();
  if (!t || t.length > 120) return null;
  const md = /^(#{1,6})\s+(.+)$/.exec(t);
  if (md) return { title: md[2].replace(/\*\*/g, '').trim(), level: md[1].length };
  const clean = t.replace(/\*\*/g, '').replace(/^(?:capítulo\s+)?(?:[IVXLC]+|\d+(?:\.\d+)*)[.)-]?\s+/i, '').replace(/:$/, '').trim();
  if (KINDS.some(([, re]) => re.test(clean)) && clean.split(/\s+/).length <= 8 && !/[.;]$/.test(t)) {
    const level = /^\d+\.\d+/.test(t) ? 2 : 1;
    return { title: clean, level };
  }
  if (/^[A-ZÁÉÍÓÚÑ0-9\s.:,-]{4,80}$/.test(t) && /[A-Z]{3}/.test(t) && t.split(/\s+/).length <= 10) return { title: t, level: 1 };
  return null;
}

export function detectSections(text: string): Section[] {
  const lines = text.split('\n');
  const heads: { title: string; level: number; start: number; headingEnd: number }[] = [];
  let pos = 0;
  for (const line of lines) {
    const h = headingInfo(line);
    if (h) heads.push({ ...h, start: pos, headingEnd: pos + line.length });
    pos += line.length + 1;
  }
  const out: Section[] = [];
  if (!heads.length || heads[0].start > 0) {
    const end = heads.length ? heads[0].start : text.length;
    if (text.slice(0, end).trim()) out.push({ id: 's0', title: heads.length ? 'Portada / inicio' : 'Documento completo', kind: heads.length ? 'Portada' : 'Sin secciones', level: 1, start: 0, end, headingEnd: 0 });
  }
  heads.forEach((h, i) => {
    const clean = h.title.replace(/^(?:[IVXLC]+|\d+(?:\.\d+)*)[.)-]?\s+/i, '');
    const kind = KINDS.find(([, re]) => re.test(clean))?.[0] || (i === 0 && h.start === 0 && h.level === 1 ? 'Portada / título' : 'Otra sección');
    // La sección termina donde empieza el siguiente título (de cualquier nivel)
    const end = i + 1 < heads.length ? heads[i + 1].start : text.length;
    out.push({ id: `s${i + 1}`, title: h.title, kind, level: h.level, start: h.start, end, headingEnd: h.headingEnd });
  });
  return out;
}

/** Reemplaza el cuerpo de una sección sin tocar el título ni el resto del documento. */
export function replaceSectionBody(text: string, s: Section, newBody: string) {
  const bodyStart = s.headingEnd ? s.headingEnd + 1 : s.start;
  const chunk = text.slice(bodyStart, s.end);
  const lead = /^\s*/.exec(chunk)?.[0] || '';
  const trail = /\s*$/.exec(chunk)?.[0] || '\n\n';
  return text.slice(0, bodyStart) + lead + newBody.trim() + (trail || '\n\n') + text.slice(s.end);
}

export function sectionBody(text: string, s: Section) {
  const bodyStart = s.headingEnd ? s.headingEnd + 1 : s.start;
  return text.slice(bodyStart, s.end).trim();
}

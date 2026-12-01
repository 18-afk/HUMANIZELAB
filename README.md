# HUMANIZE LAB
**Tu investigación, con voz propia.** Asistente de redacción académica y científica en español.

HUMANIZE LAB ayuda a estudiantes e investigadores a analizar, mejorar y revisar sus textos conservando su estilo personal, su razonamiento y el rigor científico. No es un parafraseador: diagnostica problemas concretos, propone mejoras justificadas y deja que el autor acepte o rechace cada cambio.

---

## 1. Requisitos

- **Node.js 18.17 o superior** (recomendado 20 o 22). Descárgalo en https://nodejs.org
- Una clave de la **API de Anthropic (Claude)** si quieres usar las funciones de IA. Sin clave, la aplicación funciona en **modo local**.

## 2. Instalación

```bash
# 1. Descomprime el proyecto y entra en la carpeta
cd humanize-lab

# 2. Instala las dependencias
npm install

# 3. Crea tu archivo de configuración
cp .env.example .env        # En Windows: copy .env.example .env
```

## 3. Configuración de la IA (opcional pero recomendada)

Abre el archivo `.env` y pega tu clave:

```
ANTHROPIC_API_KEY=sk-ant-xxxxxxxxxxxxxxxx
ANTHROPIC_MODEL=claude-sonnet-5-5
```

- Consigue la clave en https://console.anthropic.com/ (sección *API Keys*). El uso de la API tiene costo según los tokens procesados.
- `ANTHROPIC_MODEL`: `claude-sonnet-5-5` (rápido y económico, recomendado) o `claude-opus-5-5` (máxima calidad).
- `MAX_CHARS`: límite de caracteres por solicitud (20 000 por defecto). Los textos más largos deben trabajarse por secciones o párrafos.

**Seguridad:** la clave solo la lee el servidor (`server/`). Nunca se envía al navegador. No compartas el archivo `.env` ni lo subas a un repositorio.

## 4. Ejecución

### Modo desarrollo
```bash
npm run dev
```
Abre **http://localhost:5173**. Se inician a la vez la interfaz (Vite) y el backend (puerto 8787).

### Modo producción
```bash
npm run build
npm start
```
Abre **http://localhost:8787**. El mismo servidor entrega la interfaz compilada y la API.

---

## 5. Qué funciona sin IA y qué necesita la API

En la interfaz cada función lleva una etiqueta: **Local** (verde) o **Requiere IA** (violeta). Si no hay API configurada, los botones de IA aparecen desactivados y se explica el motivo. **No hay ninguna función simulada.**

| Módulo | Local (sin API) | Con IA |
|---|---|---|
| Análisis de texto | Frases extensas, palabras/estructuras repetidas, conectores repetidos, expresiones genéricas, ambigüedades, puntuación, afirmaciones que requieren cita, estadísticas | Diagnóstico profundo con observaciones específicas |
| Humanizador (5 estilos) | Diagnóstico | Reescritura natural y académica con explicación de cada cambio |
| Mejorar redacción | Diagnóstico | Mejoras mínimas y justificadas |
| Ortografía y gramática | Corrección automática segura (espacios, signos, mayúsculas, duplicados, «hubieron», «en base a»…) | Revisión ortográfica y gramatical completa |
| Coherencia y cohesión | Continuidad entre párrafos, posibles saltos de idea, párrafos que repiten información, guía de conectores | Contradicciones, secuencia lógica y versión más cohesionada |
| Repeticiones | Completo (palabras, frases, inicios de oración, conectores) | — |
| Revisión científica | Extracción de valores (temperaturas, concentraciones, tiempos, volúmenes, pH, estadística), consistencia de unidades y separadores decimales, sustancias | Terminología, variables, interpretación, relación objetivos–metodología (solo preguntas, nunca cambios) |
| Referencias | Citas autor-año y numéricas, citas sin referencia, referencias no citadas, datos faltantes, propuesta APA 7 con datos presentes | Revisión y formato APA 7 asistido |
| Documentos | Importar PDF/DOCX/TXT, detectar secciones, vista con formato, edición, exportación | Procesar solo la sección elegida |
| Comparador | Completo: dos columnas, aceptar/rechazar cada cambio, copiar, descargar, volver al original | — |
| Mi estilo | Perfil (longitud de oración, formalidad, tecnicismo, conectores, vocabulario, persona gramatical) | Descripción detallada del estilo |

### Garantías del sistema
- **Verificación numérica automática:** el comparador avisa si la versión nueva cambia, elimina o añade algún número respecto al original. Los cambios que afectan valores se marcan como «valor numérico».
- La IA recibe instrucciones estrictas: no inventar datos, autores, referencias ni DOI; no modificar resultados, unidades ni condiciones experimentales; no introducir errores para engañar detectores.
- No se muestran porcentajes de «detección de IA» ni se afirma quién escribió un texto.
- El texto original siempre se puede recuperar (botones *Deshacer*, *Volver al texto original* e *Historial*).

## 6. Guía rápida de uso

1. **Humanizador** → pulsa *Usar ejemplo* o pega tu párrafo.
2. Revisa el **panel derecho** (observaciones, estadísticas). Pulsa *Ver problemas resaltados* para verlos en el texto.
3. Elige un **estilo** y pulsa *Humanizar texto*.
4. En el **comparador**, haz clic en cada cambio para aceptarlo o rechazarlo, y pulsa *Aplicar al texto*.
5. Descarga el resultado en **DOCX, PDF o TXT**.

Para documentos largos usa **Documentos**: sube el archivo, elige una sección (por ejemplo, *Introducción*) y procésala sin tocar el resto. También puedes usar el modo **Párrafo por párrafo** del Humanizador.

## 7. Formato del texto

Internamente se usa un formato ligero que se conserva al exportar:

```
# Título            ## Subtítulo
**negrita**         *cursiva*
1. Lista numerada   - Viñeta
| Columna A | Columna B |
|---|---|
| dato | dato |
```

## 8. Limitaciones conocidas

- **PDF:** solo se extrae texto seleccionable (los PDF escaneados necesitan OCR externo). Las tablas y negritas de un PDF se reconstruyen de forma aproximada. Para conservar mejor el formato, usa DOCX.
- **DOCX:** se conservan títulos, negritas, cursivas, listas y tablas. Imágenes, notas al pie y cuadros de texto no se importan.
- **Exportación PDF:** usa fuentes estándar; algunos caracteres especiales (subíndices, letras griegas) pueden no mostrarse. Para esos casos, exporta a DOCX.
- La corrección ortográfica local es limitada a reglas verificables; la revisión completa requiere la IA. El editor también usa el corrector ortográfico del navegador.
- Las referencias no se verifican contra bases de datos externas: comprueba cada una en la fuente original.
- Borradores, historial y perfil de estilo se guardan solo en el navegador (localStorage).

## 9. Estructura del proyecto

```
humanize-lab/
├── server/               Backend seguro (Express)
│   ├── index.js          Rutas /api/status y /api/ai/:tarea, límites de tamaño y de solicitudes
│   ├── llm.js            Cliente de la API de Anthropic (la clave vive solo aquí)
│   └── prompts.js        Instrucciones y reglas de cada tarea
├── src/
│   ├── engine/           Motor de procesamiento de texto (sin IA, sin interfaz)
│   │   ├── analysis.ts   Diagnóstico, repeticiones, coherencia, correcciones seguras
│   │   ├── diff.ts       Comparador palabra a palabra y verificación numérica
│   │   ├── references.ts Citas, bibliografía y APA 7
│   │   ├── science.ts    Magnitudes, unidades y variables
│   │   ├── sections.ts   Detección de secciones del documento
│   │   ├── style.ts      Perfil de estilo personal
│   │   └── text.ts       Utilidades lingüísticas
│   ├── lib/              Importación (PDF/DOCX/TXT), exportación (DOCX/PDF/TXT), cliente API
│   ├── components/       Componentes reutilizables (editor, comparador, panel de análisis…)
│   ├── pages/            Un espacio de trabajo por herramienta
│   └── App.tsx           Menú lateral, cabecera, historial y notificaciones
└── .env.example          Plantilla de configuración
```

## 10. Solución de problemas

- **«Modo local (sin IA)» aunque puse la clave:** revisa que el archivo se llame exactamente `.env` (no `.env.txt`) y reinicia `npm run dev`.
- **«La clave de API no es válida (401)»:** copia de nuevo la clave desde la consola de Anthropic.
- **«No se pudo conectar con el servidor»:** asegúrate de que el backend esté en marcha (`npm run dev` inicia ambos).
- **El texto supera el límite:** trabaja por secciones (módulo Documentos) o por párrafos.

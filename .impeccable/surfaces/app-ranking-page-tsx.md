---
version: 1
slug: "app-ranking-page-tsx"
primary_target: "app/ranking/page.tsx"
related_targets: ["app/page.tsx","app/subjects/[id]/page.tsx"]
---

# Surface Brief: Ranking Global de Rangos

- **Scope**: Nueva vista dedicada `/ranking` (`app/ranking/page.tsx`, más soporte móvil/Tauri en `MobileRankingGate`), navegación compartida en la barra superior entre `/` (`Asignaturas`) y `/ranking` (`Ranking`), y tarjeta resumen de tu rango actual en `/`.
- **Visitor mode**: Operate (`code-led`, extensión dentro del mundo establecido "The Academic Ledger"; composición seleccionada `structure-leader-duel`).
- **Audience & job**: Estudiantes de FP e instituto en móvil y escritorio que consultan su puesto en el ranking global de faltas injustificadas ("del más faltón al menos faltón"), revisan cuánto margen les falta para alcanzar el siguiente rango oficial y exploran la clasificación filtrando por nombre o nivel de rango.
- **Constraints**:
  - Metodología **Atomic Design** estricta (`atoms` → `molecules` → `organisms` → `templates`) gobernada únicamente por tokens en `app/tokens.css` y clases semánticas en `app/components.css`; toda lógica de datos y red reside en `components/containers/`.
  - Toque competitivo contenido dentro de la paleta neutra cálida y el borde de 1 px (`Geist Sans` + `Geist Mono` con `tabular-nums`, acento cobalto único, sin trofeos estridentes, sin gradientes decorativos, sin tarjetas anidadas ni kickers sobre encabezados).
  - Reutilizar exclusivamente los endpoints existentes (`GET /api/ranks`, `GET /api/ranks/me`, `GET /api/ranking`) mediante `useRankSystemConnection` y `useMyRankConnection`.
  - Mantener compatibilidad completa con el export estático móvil de Tauri (`NEXT_PUBLIC_APP_TARGET=mobile`), modo claro/oscuro nativo, `forced-colors` y áreas táctiles mínimas de `48px`.

## Direction contract

THESIS: Panel comparativo operativo que enfrenta directamente al podio global en cabeza frente a la posición, el rango actual y el margen exacto hacia el siguiente escalón del estudiante, evitando gamificación estridente y tarjetas anidadas.

OWN-WORLD: Superficie base neutra cálida (`#F7F7F5` en claro / `#151514` en oscuro), paneles delimitados por bordes de 1 px (`#FFFFFF` con `#E5E5E0` / `#1D1D1B` con `#2E2E2B`), tinta principal de alto contraste (`#181817` / `#F3F2EE`), secundaria (`#5A5A54` / `#A8A79F`), acento cobalto único (`#2151D6` / `#7CA6FF`) para la posición del usuario, progreso, foco y acción de salto rápido. Tipografía Geist Sans y numeración tabular Geist Mono para puestos, porcentajes y horas.

STORY: El estudiante entra desde la navegación superior o desde la tarjeta resumen de su rango en `/`, ve al instante el Top 3 global frente a su propio rango y progreso hacia el siguiente nivel, busca o filtra por escalón en la tabla completa, salta con un toque a su fila y consulta los 8 umbrales oficiales en la escalera inferior.

FIRST VIEWPORT: Barra superior (`WorkspaceTopbar`) a ancho completo con marca, conmutador de navegación (`Asignaturas` / `Ranking`), usuario y cierre de sesión. Debajo, encabezado `h1` directo (`Ranking global`) con contador de participantes y botón `Actualizar`; bloque comparativo superior en dos columnas iguales: a la izquierda `Podio en cabeza` con lista delimitada por líneas de `#1`, `#2` y `#3` con énfasis contenido de puesto y rango; a la derecha `Tu posición y progreso` con rango actual, nivel, porcentaje injustificado, horas acumuladas, barra nativa `<progress>` hacia `nextRank`, diferencia frente al líder y botón `Ir a mi fila`. A continuación, barra de búsqueda por nombre, selector de filtro por rango, tabla semántica ordenada del más faltón al menos faltón (adaptable a filas compactas sin desbordamiento en móvil) y, al pie, la escalera de los 8 rangos filtrables con su umbral porcentual y recuento de estudiantes. Interacción firma: el clic sobre cualquier escalón de la escalera o en `Ir a mi fila` sincroniza filtro, desplazamiento suave y foco accesible sobre la fila del estudiante con transición de `180ms` (`cubic-bezier(0.22, 1, 0.36, 1)`).

FORM: Comparativa líder vs. tu rango (candidato 6 de 7, estructura elegida en ronda de superficie), seed:54a0646eac855214

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

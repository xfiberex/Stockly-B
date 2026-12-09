**Estado:** fase 2
**Commits:** solo texto · uno por tanda
**Rama de trabajo:** main

> **Fase 2, aprobada por el usuario el 2026-12-08:** «aplica AUD-021».
> - Se trabaja en `main`, según la regla del `CLAUDE.md` del proyecto: sin ramas de tarea; commit y push los hace el propietario.
> - Tanda única: AUD-021, con un texto de commit por repositorio.
> - `corrector-tarea` con Sonnet · medium: área 2, suelo Media, esfuerzo Bajo.

# Progreso · auditoría 2026-12-08-pr

## Alcance acordado (2026-12-08)

- **Preset `pr`:** alcance `diff main~3` en los dos repositorios, profundidad **rápida** (solo Crítico y Alto).
  - **Stockly-B:** base `62c7024` → `1b29a47` (main, árbol limpio). 29 archivos cambiados, 0 nuevos, 0 borrados. Lista: `trabajo/diff-B.txt`.
  - **Stockly-F:** base `780ed11` → `d552021` (main, árbol limpio). 37 archivos cambiados, 0 nuevos, 0 borrados. Lista: `trabajo/diff-F.txt`.
- **Áreas incluidas:** 2, 5, 7 y 8. **Excluidas:** el resto, por quedar fuera del preset.
- **Excluidos de la lectura:**
  - `pnpm-lock.yaml`
  - `api.generated.ts`
  - `.impeccable/critique/*`
  - los `.md`
- **Verificación en ejecución:** no se hizo; es solo estática.
- **`pnpm audit`:** no se ejecutó, porque la respuesta del usuario fue ambigua («sí [o: no]») y la herramienta consulta el registro de npm.
- **Host de `DATABASE_URL`:** `localhost`. Se comprobó solo el host, sin volcar el `.env`.
- **Plan de uso:** Pro, equilibrado, con 2 subagentes y 1 sesión.

## Encargos y coste

| Encargo | Subagente | Modelo · esfuerzo (real) | Unidades | Tokens |
|---|---|---|---|---|
| Línea base | principal | Opus 5.5 | — | — |
| Superficie del área 2 | recolector-datos | Haiku · low | 0,25 | 63.804 |
| Área 7 | auditor-area | Sonnet 5.5 · high | 1,5 | 118.833 |
| Área 2 | auditor-area | Sonnet 5.5 · high | 1,5 | 161.188 |
| Área 8 | auditor-area | Sonnet 5.5 · medium | 1 | 55.651 |
| Área 5 (más una reanudación) | auditor-area | Sonnet 5.5 · medium | 1 | 78.627 (acumulado) |
| Verificación de Crítico y Alto | — | no hizo falta (0 Crítico, 0 Alto) | 0 | — |

**Escalados:**
- **Área 5:** se reanudó una vez porque había dejado sin abrir cuatro pantallas de acceso del diff. Siguió con el mismo modelo, porque era una cobertura incompleta y no un error de criterio.
- **Área 2:** sus tres puntos «para escalar» los resolvió la conversación principal:
  - **Pre-secuestro de cuenta:** Medio y anterior al diff → H-03.
  - **Importes en otros módulos:** decisión de producto → H-01 y fila en «Sin tarea» del ROADMAP.
  - **Fuerza bruta por cuenta:** anterior al diff → zonas no cubiertas.

**Calibración:**
- Sonnet medium: unos 67.000 tokens por unidad.
- Sonnet high: unos 140.000 tokens por encargo de peso 1, lo que da un factor real de unos 2,1 frente a medium (se suponía 1,5).
- El encargo de Haiku no es un área, así que no da factor.

## Estado de las áreas

- [x] 2 · [x] 7 · [x] 8 · [x] 5. Ninguna tiene Crítico ni Alto.

## Destino de las entradas de los archivos de hallazgos

**«Para otras áreas»:**

| Entrada | Origen | Destino |
|---|---|---|
| `/reports/expiring` con coste para todos los roles | 07 → 2 | El área 2 la valoró → H-01 |
| Token de restablecer no atómico | 07 → 2 | → H-05 |
| Caché tras cerrar sesión | 07 → 2 | → H-02 |
| `getPeriod` calcula y luego quita los importes | 07 → 1 | Área 1 excluida; correcto y sin fuga. Se anota aquí, no en el informe |
| `verify-email` y `refresh` sin limitador propio | 02 → 3 | Zonas no cubiertas |
| Documentar `COOKIE_*` y `trustProxy` | 02 → 12 | Zonas no cubiertas, dentro de «verificación en ejecución» |

**«Hipótesis»:**

| Origen | Destino en el informe |
|---|---|
| 02: H-1 | H-01 |
| 02: H-2 | H-02 |
| 02: H-3 | H-05 |
| 02: H-4 | H-10 |
| 02: H-5 | H-09 |
| 07: 1 | H-02 |
| 07: 2 | H-04 |
| 07: 3 | H-05 |
| 07: 4 | H-08 |
| 08: H-1 y H-5 | H-06 |
| 08: H-2 | H-07 |
| 08: H-3 (frescura del contrato en la CI de F) | No se lleva al informe: la línea base de F no la ejecuta, y en local la comprobó el área 7 (fresco) |
| 08: H-4 (migración local) | No se lleva al informe: es Bajo y ya lo documenta `CLAUDE.md` |
| 05: todas | H-11, agrupadas |

**«Pendiente de verificar en ejecución»:** todas las entradas quedan como no comprobadas, porque no se acordó ejecución. Van a §10 del informe.

## `validar.sh` (2026-12-08)

8 errores y 10 avisos, revisados y aceptados:
- **Errores de índice e ID libre:** el validador no lee las filas `| AUD-NNN |` del esquema propio del proyecto, que se conserva por acuerdo. El recuento del proyecto da 20 cerradas y 0 abiertas, igual que el índice.
- **Error de `git status` en `docs/CONTEXTO.md`:** es el equivalente de `CONTEXT.md` en este proyecto, un entregable.
- **Avisos de correos** (`*@stockly.app`) **y fechas relativas** en ROADMAP y CHANGELOG: son líneas anteriores a esta auditoría y no se tocan.
- **Aviso de «informe anterior no encontrado»:** las notas anteriores salen de 2026-10-31, mientras el validador tomó el de 2026-11-07-critica.

## Entregables tocados

- `docs/ROADMAP.md`: párrafo en «Tareas abiertas», línea del índice y una fila en «Sin tarea».
- `docs/CONTEXTO.md`: párrafo en §3.
- `CHANGELOG.md`: fila de hitos.

## SCA, añadido el 2026-12-08 tras el «sí» explícito del usuario

`pnpm audit`:

| Repo | Todas las dependencias | Solo producción (`--prod`) |
|---|---|---|
| B | 21 avisos (9 moderados, 9 altos, 3 críticos) | 3: `cross-spawn` 7.0.6, vía `prisma > @prisma/dev > foreground-child` |
| F | 38 avisos | 6: `react-router` 7.18.2 |

- `pnpm run auditoria`, el paso de `verify`, sale con **exit 1 en los dos repositorios**.
- Se propuso como AUD-021 (Alto). `verificador-hallazgos` (Sonnet · high, 41.471 tokens) lo **rebajó a Medio**: confirma el hecho, pero la explotabilidad en producción es nula (`cross-spawn` solo en Windows y podado de la imagen Linux; `react-router`, avisos de SSR en una SPA).
- Aceptado: AUD-021 queda en Medio, Tier 2, esfuerzo Bajo, con tarea aunque la profundidad sea rápida, porque rompe `verify`.
- `git status`: sin cambios tras ejecutarlo.
- `validar.sh` tras AUD-021: 6 errores, todos de las filas cerradas `| AUD-NNN |` que no lee. Las abiertas cuadran: 1 en el índice y 1 en el informe.
- **Bloqueado por la guardia:** el párrafo de AUD-021 en `docs/CONTEXTO.md`. La guardia solo reconoce `CONTEXT.md`. Pendiente de que el usuario lo autorice.

## Fase 2 · tanda 1 (2026-12-08)

**AUD-021: cerrada.**

| Encargo | Modelo · esfuerzo | Tokens |
|---|---|---|
| corrector-tarea | Sonnet 5.5 · medium | 20.084 |

**Diff revisado por la conversación principal:** solo cambian los lockfiles.
- B: `pnpm-lock.yaml`, `cross-spawn` 7.0.6 → 7.1.2.
- F: `pnpm-lock.yaml`, `react-router` y `react-router-dom` 7.18.2 → 7.18.7.
- `package.json` de F sin cambios: pnpm había subido el suelo y el corrector lo devolvió a `^7.18.2`.

**Pruebas:**
- `pnpm verify` sale con 0 en los dos repos (lo ejecutó el corrector): B 1899/1899, F 1182 + 1 omitido. Igual que la línea base.
- `pnpm run auditoria`, repetido aquí: 0 avisos en los dos.

**Criterio de aceptación:** cumplido.

**Entregables:**
- ROADMAP: fila en la tabla de cerradas, índice 0 abiertas y 21 cerradas, contadores actualizados.
- CHANGELOG: «Seguridad», en la línea de dependencias.
- CONTEXTO: párrafo de §3, con permiso del usuario.

**Visto por el camino, sin tarea:**
- pnpm global 11.20.0 frente al 12.4.1 que fija el proyecto (el proyecto usa el suyo).
- `prom-client` 15.1.3 marcado como obsoleto.

## Siguiente acción

Fase 1 entregada. Pendientes del usuario:
- autorizar el párrafo de AUD-021 en `docs/CONTEXTO.md`;
- decidir si se aplica AUD-021 en la Fase 2 y el modo de commit.

Opcional: verificar H-02 en el navegador y decidir el alcance de AUD-009 (H-01).

## Verificación de H-02 en el navegador (2026-12-08, a petición del usuario)

**Entorno:**
- `pnpm dev` en B (:3000) y en F (:5173), con la base de desarrollo local.
- Chrome DevTools MCP, en una pestaña con contexto aislado.
- Cuentas de demostración del seed (`admin@`, `almacen@`), documentadas en el README.
- No se volvió a sembrar ni se escribió nada salvo los inicios de sesión.

**Primera pasada** (34 s entre la carga del ADMIN y la de WAREHOUSE): a los 1,5 s no se veían importes y hubo una petición nueva a `/reports`. La causa es que `staleTime` es de 30 s. No se capturó el primer fotograma.

**Segunda pasada** (todo en menos de 1 s, con un script en la página y un `MutationObserver`):
- WAREHOUSE ve «Valor a coste», «Margen potencial» y «$980,877» a los 136 ms del clic.
- Siguen en pantalla a los 4 s.
- 0 peticiones nuevas.

**Resultado:** confirmada → AUD-022 (Medio, Tier 2). Evidencia: `evidencias/h02-warehouse-ve-importes-admin.png`.

**Entregables tocados:** INFORME (§0, §1, §2 con el área 2 a 9, §3, §4, §7, §8 y §10), ROADMAP (ficha, índice y contadores) y CONTEXTO §3.

## Fase 2 · tanda 2 (2026-12-08): AUD-022, cerrada

**Encargo:** corrector-tarea con Sonnet 5.5 · high (sesiones → complejidad Alta), 41.908 tokens.

**Diff de F, revisado por la conversación principal:**
- `useLogout.ts` y `useLogin.ts` hacen `qc.clear()`.
- `axios.ts` usa `queryClient.clear()` en los dos puntos de salida forzada.
- Test nuevo: `src/tests/auth/vaciarCache.test.tsx`, con 2 tests.
- Nada fuera de la tarea.

**Pruebas:**
- La falsificación la hizo el corrector: con `removeQueries` de `user` fallan los dos tests.
- `pnpm verify` de F sale con 0: 1.184 tests y 1 omitido.

**Navegador (conversación principal):**
- Se repitió el recorrido de H-02: WAREHOUSE no ve importes en ningún momento y `/reports` se vuelve a pedir (1 petición). Tras el login la ruta va directa a `/`.
- Evidencia: `evidencias/aud-022-despues-warehouse-sin-importes.png`.
- El primer intento chocó con el limitador de login (10 cada 15 min). El backend se arrancó con `RATE_LIMIT_MAX=1000 AUTH_RATE_LIMIT_MAX=1000` solo en el proceso, sin tocar `.env`. Al acabar se restableció: arrancado con `pnpm dev` normal, `RateLimit-Limit: 100` comprobado y parado.

**Entregables:**
- ROADMAP: fila en cerradas, índice 0 abiertas y 22 cerradas.
- CHANGELOG: «Seguridad».
- CONTEXTO §3.

**Visto por el camino, sin tarea:** `useUpdatePassword` y `useUpdateProfile` siguen quitando solo `user`. No cambian de usuario.

## H-01, decidida (2026-12-08)

**Decisión del usuario:** «amplía AUD-009 y abre las dos tareas». La regla: el coste es del ADMIN; el precio de venta, de todos. El total de cada venta suelta sigue visible para todos.

**Tareas abiertas en el Tier 1** (al incumplir una decisión tomada, son Alto):
- AUD-023: `costPrice` y `cost-history`.
- AUD-024: líneas de compra, `costValue` de almacenes, `unitCost` de conteos y `/reports/expiring`.

El `unitCost` de los conteos no estaba en H-01: salió al leer el contrato para las fichas.

**Sin verificador:** la severidad no sale de una auditoría, sino de la decisión del propietario, y las fugas están comprobadas en el contrato y en `PERMISOS`.

**Entregables:**
- ROADMAP: fichas, índice (2 abiertas, 22 cerradas, siguiente ID AUD-025) y fila quitada de «Sin tarea».
- CONTEXTO: §6, la decisión; §3, la nota.
- INFORME: fila H-01.

**Siguiente acción:** si el usuario lo aprueba, Fase 2 con AUD-023 y luego AUD-024, cada una con `corrector-tarea` Sonnet · high (autorización → complejidad Alta).

## Fase 2 · tanda 3 (2026-12-08): AUD-023 y AUD-024, una a una, las dos cerradas

| Tarea | Encargo | Tokens |
|---|---|---|
| AUD-023 | corrector-tarea Sonnet · high | 207.982 |
| AUD-024 | corrector-tarea Sonnet · high | 224.148 |

**Diffs revisados por la conversación principal:**
- El patrón es `{ verCoste }`, oculto por defecto, con el rol en el controlador y la clave omitida.
- `check` de B y F y `lint` de F repetidos aquí: exit 0.

**Tests:**
- B: 1.899 → 1.933 → 1.963.
- F: 1.184 → 1.190 → 1.205, más 1 omitido.
- `verify` en verde en los dos, lo ejecutó el corrector.

**Decisiones de los correctores, aceptadas:**
- `?withoutCost=true` da 403 a quien no es ADMIN.
- Se quitan también los avisos «sin coste» (`productsWithoutCost`, `unitsWithoutCost`, `linesWithoutCost`).

**Nuevo por el camino:**
- **AUD-025** (Alto, Tier 1): `SaleOrderItem.unitCost` se esparce en las respuestas de venta. Comprobado en el servicio y el esquema; abierto sin aplicar, para preguntar al usuario.
- Menor, sin tarea: el subtítulo de Caducidades dice «sin valor a coste» un instante mientras carga.
- Previo, sin tarea: `price-history` documenta `product` como `productoSchema` pero devuelve la fila cruda.

**ROADMAP:** 1 abierta y 24 cerradas, siguiente ID AUD-026. CHANGELOG actualizado.

**Siguiente acción:** preguntar si se aplica AUD-025.

## CI de F en rojo tras AUD-023/024 (`verify` #63)

**Fallo:** el E2E de T5-15 (`e2e/flows.spec.ts:1223`, en chromium y Mobile Chrome) esperaba «$25.00 a coste» en `/expiry` con la página `almacen` (WAREHOUSE). Con AUD-024 ese rol ya no lo ve.

**Diagnóstico:** el comportamiento es el correcto y lo que había que cambiar era el test. Los correctores no ejecutaron el E2E porque no está en `verify`.

**Arreglo de la conversación principal:**
- WAREHOUSE: sin «a coste».
- ADMIN (`page`): «$25.00 a coste».
- `eslint` en verde. No se ejecutó el E2E en local porque vuelve a sembrar la base de desarrollo: lo confirma la CI.

**Lección**, anotada en la fila de AUD-024: una tarea que cambia lo que ve un rol necesita `pnpm test:e2e:full`.

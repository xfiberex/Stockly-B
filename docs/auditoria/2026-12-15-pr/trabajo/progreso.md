**Estado:** cerrada
**Commits:** solo texto · uno por tanda
**Rama de trabajo:** main

# Progreso · auditoría 2026-12-15-pr

## Alcance acordado (2026-12-15)

- **Preset `pr`, reajustado:** el diff frente a `origin/main` estaba vacío en los dos repositorios (`main` = `origin/main` tras `git fetch --prune`; árbol limpio, 0 sin seguimiento). Con el acuerdo del usuario, el perímetro es **lo subido desde la revisión anterior** (`2026-12-08-pr`), más lo que llama o es llamado por esos archivos.
  - **Stockly-B:** base `897d745` → `884e2e6` (main, árbol limpio). 29 archivos cambiados, 0 nuevos sin seguimiento, 0 borrados. Lista: `trabajo/diff-B.txt`.
  - **Stockly-F:** base `d552021` → `82a87aa` (main, árbol limpio). 28 archivos cambiados, 0 nuevos sin seguimiento, 0 borrados. Lista: `trabajo/diff-F.txt`.
  - Tareas que entraron en ese tramo: AUD-021 (dependencias), AUD-022 (caché del cliente al cambiar de sesión), AUD-023 y AUD-024 (coste solo para ADMIN).
- **Excluidos de la lectura:** `pnpm-lock.yaml` (lo cubre `pnpm audit`), `api.generated.ts` (generado; se lee solo para cotejar el contrato), los `.md` y la carpeta `docs/auditoria/2026-12-08-pr/` (entregables, no código).
- **Áreas incluidas:** 2 Seguridad, 7 Arquitectura, 8 QA y 5 Accesibilidad (el diff toca pantallas). **Excluidas:** el resto, por quedar fuera del preset.
- **Profundidad:** rápida (solo Crítico y Alto).
- **Verificación en ejecución:** no; solo estática. Si un Alto la necesita, se pregunta antes de levantar nada.
- **Línea base:** `pnpm verify` en los dos repositorios. Los tests de B van contra `Stockly_test` en `localhost` (`jest.setup.js` reescribe el nombre de la base). `verify` de B ejecuta `prisma migrate deploy` contra la base de desarrollo local; el diff no trae migraciones. E2E no se ejecuta: la CI lo pasó con `82a87aa`.
- **`pnpm audit`:** incluido, aceptado por el usuario (envía la lista de dependencias al registro de npm). Va dentro del paso `auditoria` de `verify`.
- **Plan de uso:** Pro, opción A: 2 subagentes en paralelo, 1 sesión.

## Encargos y coste

| Encargo | Subagente | Modelo · esfuerzo | Unidades | Tokens |
|---|---|---|---|---|
| Línea base | recolector-datos | Haiku · low | 0,5 | pendiente |
| Superficie del área 2 | recolector-datos | Haiku · low | 0,25 | 111.024 (45 rutas, 31 con coste o importe) |
| Área 2 | auditor-area | Sonnet · high | 1 | 247.115 (1 Alto candidato: P-02-1; 45/45 rutas) |
| Área 7 | auditor-area | Sonnet · high | 1 | 128.927 (0 Crítico, 0 Alto; H-1 = causa raíz de P-02-1) |
| Áreas 8 y 5 | auditor-area | Sonnet · medium | 1 | 100.028 (8: 2 Alto candidatos, P-08-1 y P-08-2; 5: 0) |
| Línea base | recolector-datos | Haiku · low | 0,5 | 49.364 |
| Verificación P-02-1 (+ P-08-1) | verificador-hallazgos | Sonnet · high | 0,5 | parado a medias: P-02-1 era `AUD-025`, ya abierta en el ROADMAP |
| Verificación P-08-2 | verificador-hallazgos | Sonnet · high | 0,5 | 48.140 → **rebajado a Medio** (el PDF pinta el mismo objeto recortado que el JSON probado) |
| Repetición de `test:coverage` en B | principal | — | — | 76/76 suites, 1963 pasan, 96,99 % de sentencias |

**Calibración:** Sonnet high, ≈ 129.000–247.000 tokens por área sobre un diff de unas 1.700 líneas (el área 2 cuesta el doble porque recorre las 45 rutas). Sonnet medium, ≈ 50.000 por área (8 y 5 en un solo encargo, 100.028). Haiku, de 49.000 a 111.000 por encargo.

**Línea base de B en rojo por el entorno, no por el diff:** este portátil no tenía la migración `20261119120000_aud_020_quien_invita` (llegó del PC). `verify` la aplicó a la base de desarrollo `stockly` (`migrate deploy`), pero `Stockly_test` no se migra sola (trampa documentada en `Stockly-B/CLAUDE.md`): 1615 de 1963 tests fallaron con «column (not available) does not exist». Se aplicó el SQL de esa migración a `Stockly_test` con `prisma db execute` (procedimiento documentado del proyecto; base local de pruebas) y se repite `pnpm run test:coverage`.

**Destino de P-08-1:** misma causa raíz que P-02-1 → un solo hallazgo, con «también afecta a: QA».

## Estado de las áreas

- [x] 2 · [x] 7 · [x] 8 · [x] 5 (revisión estática terminada; falta verificar los Alto)

## Consolidación (1.4)

- **P-02-1 y P-08-1** → `AUD-025` (ya conocido, abierto desde 2026-12-08). Se añaden a su ficha la ruta `ship`, `totalesDeVenta.ts:46-56` y el barrido `CLAVES_DE_COSTE`. No hay ID nuevo: el siguiente libre sigue siendo `AUD-026`.
- **P-08-2** → rebajado a Medio por el verificador → INFORME §6 y §7 (H-02).

**Destino de las entradas:**

| Entrada | Origen | Destino |
|---|---|---|
| H-1 errores de Prisma en bulk-stock/import | 02 | INFORME §7 H-03 |
| H-2 caché entre pestañas | 02 | §7 H-05 |
| H-3 `useUpdatePassword` | 02 | §7 H-06 |
| H-4 `shippedRevenue` | 02 | §7 H-10 (decisión ya tomada, CONTEXTO §6) |
| Para otras áreas: QA sin barrido de ventas | 02 | `AUD-025` |
| Para otras áreas: `segunCoste` duplicado | 02 | §7 H-01 |
| Para otras áreas: `bulkStockSchema` sin tope | 02 | §7 H-03 |
| Pendiente en ejecución (P-02-1, H-1, H-2, barrido) | 02 | §10, no comprobado (solo estática por acuerdo) |
| H-1 recorte repartido | 07 | §7 H-01 |
| H-2 despliegue en dos tiempos | 07 | §7 H-07 |
| H-3/H-4 `?aviso` y `?tab` | 07 | §7 H-08 |
| Para otras áreas: recorte común | 07 | §7 H-01 |
| Para otras áreas: ADR de la política de coste (área 10) | 07 | fuera del alcance (área 10 excluida); se menciona en H-07 |
| Pendiente en ejecución (barrido, WAREHOUSE) | 07 | §10 |
| H AUD-022 sin test de 401 | 08 | §7 H-04 |
| H línea base B | 08 | resuelta: se migró `Stockly_test` y la suite pasa (§9) |
| H rutas sin aserción (labels, CSV, export) | 08 | §7 H-09 |
| H E2E de `/expiry` | 08 | sin destino: es correcto, no es hallazgo |
| Para otras áreas: CI/línea base | 08 | §9 |
| Pendiente en ejecución (tests de coste, cobertura) | 08 | hecho: suite de B en verde, 96,99 % |
| Hipótesis de tablas, pestañas, avisos y grid | 05 | §7 H-11 (los avisos y las tablas, sin hallazgo) |
| Pendiente en ejecución (teclado, contraste oscuro) | 05 | §10 |

## Validación (1.6)

`validar.sh`: 6 errores y 6 avisos.
- Los 6 errores son las filas del índice. El validador no lee las cerradas `| AUD-NNN |` del esquema propio del proyecto, igual que el 2026-12-08. Los contadores del ROADMAP dan 1 AUD abierta y 24 cerradas, igual que el índice: **se da por bueno**.
- Avisos: los correos `@stockly.app` son cuentas del seed, y las fechas relativas («ayer», «mañana») están en texto anterior a esta revisión. **Se dan por buenos.**
- Notas: 4 de 4 coinciden con la rúbrica. Veredicto: «con reservas».

**`CONTEXTO.md`:** la guardia del plugin solo reconoce `CONTEXT.md` y bloqueó la edición de `docs/CONTEXTO.md`, que es el contexto vivo del proyecto. Se escribe al cerrar, con el estado ya en «cerrada».

## Siguiente acción

Ninguna en la Fase 1. La Fase 2 espera a que el propietario apruebe tareas; la candidata es `AUD-025`.

## Fase 2 (2026-12-15)

Aprobada por el propietario: «sí, aplica AUD-025». En `main`, solo el texto del commit, uno por tanda (regla del `CLAUDE.md` del proyecto).

| Tarea | Subagente · modelo · esfuerzo | Motivo | Tokens | Resultado |
|---|---|---|---|---|
| AUD-025 | corrector-tarea · Sonnet 5.5 · high | complejidad Alta (autorización y contrato de API), esfuerzo Bajo | 92.231 | hecho, sin escalado |

- **Diff revisado:** solo `sale-orders.service.ts` (`aLineaDeRespuesta`, con los campos del contrato) y `coste-solo-admin-operativo.test.ts` (+13 tests). No toca el contrato ni F.
- **Falsificación:** volver a esparcir `...item` tira 12 de 13 tests.
- **`pnpm verify` de B**, repetido por la conversación principal porque la pasada del corrector se cortó en `smoke` por carga de la máquina: verde de principio a fin, 76 suites, 1976 tests, 96,99 % de sentencias, `smoke` 200 y `auditoria` sin avisos (388 s).
- **F:** sin cambios.
- **Entregables:** el ROADMAP (ficha quitada, fila de cerradas, índice en 0 abiertas y 25 cerradas, cabecera), el CHANGELOG y `CONTEXTO.md` (§3 y §6, y la entrada de la revisión).
- **Nuevo por el camino:** nada.

# Auditoría · Stockly (B + F) · 2026-12-08 · revisión de cambios (`pr`)

## 0. Alcance acordado

- **Commits auditados:**
  - Stockly-B `1b29a47`: rama `main`, árbol limpio.
  - Stockly-F `d552021`: rama `main`, árbol limpio.
- **Alcance:** preset `pr`, diff frente a `main~3` en cada repositorio, más lo que llama o es llamado por los archivos cambiados.
  - **B:** base `62c7024`. 29 archivos cambiados, 0 nuevos sin seguimiento y 0 borrados (`git diff --name-only --diff-filter=d`, `git ls-files --others`, `--diff-filter=D`).
  - **F:** base `780ed11`. 37 archivos cambiados, 0 nuevos y 0 borrados.
  - Las listas están en `trabajo/diff-B.txt` y `trabajo/diff-F.txt`.
  - Corresponde a las tareas `AUD-010`, `AUD-014`, `AUD-015`, `AUD-019` y `AUD-020`, cerradas entre el 2026-11-17 y el 2026-11-19.
- **Áreas incluidas:**
  - 2 Seguridad
  - 5 Accesibilidad, porque el frontend cambia pantallas
  - 7 Arquitectura, datos y resiliencia
  - 8 QA y testing
- **Áreas excluidas:** 1, 3, 4, 6 y 9 a 14, por quedar fuera del preset `pr`.
- **Archivos excluidos de la lectura:**
  - `pnpm-lock.yaml`
  - `Stockly-F/src/shared/contratos/api.generated.ts`, que es generado. Sí se comprobó que está al día.
  - `.impeccable/critique/*`
  - los `.md`, que solo se usaron para contrastar los cierres
- **Profundidad: rápida.** Solo se reportan hallazgos Crítico y Alto. Lo de menor severidad va a hipótesis (§7).
- **Verificación:** solo estática en las cuatro áreas, como corresponde al preset `pr`. Las suites de tests sí se ejecutaron (§9).
- **Muestreo del área 5:**
  - Revisadas enteras: las ocho pantallas de acceso, `SelectorDeZonaHoraria` y `ReintentoEnLinea`.
  - Por muestra (diff filtrado por ARIA, ids y botones): Reportes, Informe por periodo, Conteos y Caducidades.
  - Solo el diff: `customers`, `dashboard`, `products`, `purchase-orders` y `sale-orders`.
- **Superficie (área 2):** 24 de 24 puntos de entrada revisados (auth 13, users 6, reports 5), según `trabajo/superficie.md`. Los 24 tienen autorización correcta.
- **Modelos:**

  | Área | Modelo · esfuerzo | Escalados |
  |---|---|---|
  | 2 | Sonnet 5.5 · high | Sus tres puntos «para escalar» los resolvió la conversación principal (Opus 5.5) |
  | 7 | Sonnet 5.5 · high | — |
  | 8 | Sonnet 5.5 · medium | — |
  | 5 | Sonnet 5.5 · medium | Se reanudó una vez para completar la cobertura de cuatro pantallas de acceso que no había abierto |

  El inventario de la superficie lo hizo Haiku · low.
- **Muestreo de los Medio de Haiku:** no aplica, porque Haiku no auditó ningún área y la profundidad es rápida.
- **Verificación independiente:** no hizo falta, porque no salió ningún Crítico ni Alto.
- **Supuestos:**
  - El host de `DATABASE_URL` es `localhost`; se comprobó solo el host. La suite del backend corrió contra `Stockly_test` local.
  - `pnpm audit` no se ejecutó, porque la respuesta del usuario fue ambigua y la herramienta consulta el registro de npm (§10).

## 1. Resumen ejecutivo

**Veredicto de release:** apto

Los cambios de las cinco últimas tareas no introducen ningún hallazgo Crítico ni Alto en seguridad, arquitectura, QA ni accesibilidad, y ninguna de las tareas se cerró en falso en lo que toca a estas áreas.
- **AUD-015:** el recorte de importes para quien no es ADMIN es completo en JSON, CSV y PDF. Falla cerrado: las claves no existen, no van a cero. Además, el rol sale de la base en cada petición.
- **AUD-020:** la invitación fija `invitedById` en el servidor y no expone el correo de quien invita. La migración es aditiva y usa `ON DELETE SET NULL`.
- **AUD-014:** restablecer la contraseña verifica la cuenta sin saltarse la aprobación.
- **Línea base en verde:**
  - B: 1.899 de 1.899 tests.
  - F: 1.182 tests en verde y 1 omitido a propósito; `check` y `lint` sin errores.

Lo que conviene mirar está en hipótesis (§7), todo de severidad probable Media o Baja:
- la caché del cliente no se vacía al cerrar sesión;
- otras rutas siguen enseñando importes a todos los roles, una decisión de producto abierta;
- el pre-secuestro de una cuenta registrada por un tercero;
- el PDF sin importes no se prueba por contenido.

**Los 5 hallazgos más graves:** ninguno en el alcance y la profundidad acordados.

## 2. Puntuación por área

La auditoría anterior (2026-10-31) también fue rápida y con los mismos modelos, pero sobre el repositorio entero. Esta mide solo el diff de cinco tareas, así que la diferencia no es comparable aunque coincidan profundidad y modelo.

| Área | Nota | Profundidad · modelo | Anterior | Δ | Verificación | Justificación |
|---|---|---|---|---|---|---|
| 2 · Seguridad | 10 | rápida · Sonnet high | 2,5 | no comparable | solo estática | Sin Crítico ni Alto en las 24 rutas del diff. La fuga de importes que corrigió AUD-015 está cerrada en los tres formatos. Δ no comparable: alcance diff frente a repo entero |
| 5 · Accesibilidad | 10 | rápida · Sonnet medium | 10 | no comparable | solo estática | Sin barreras A/AA. Foco y título gestionados al cambiar de pantalla dentro de la misma ruta. Δ no comparable: alcance diff |
| 7 · Arquitectura | 10 | rápida · Sonnet high | 7 | no comparable | solo estática | Migración segura, contrato B ↔ F al día, recorte coherente entre formatos. Δ no comparable: alcance diff |
| 8 · QA y testing | 10 | rápida · Sonnet medium | 7 | no comparable | solo estática | Los cambios de riesgo tienen tests con aserciones reales contra el contrato. Δ no comparable: alcance diff |

## 3. Hallazgos

Ningún hallazgo Crítico ni Alto en el alcance acordado. Las observaciones de menor severidad, que la profundidad rápida no reporta como hallazgos, están en §7.

## 4. Orden de ataque recomendado

No hay tareas nuevas. Si se quiere actuar sobre las hipótesis, este es el orden sugerido:
1. **H-02 (caché tras cerrar sesión):** es la única que puede enseñar importes de ADMIN a otro rol. Se verifica en cinco minutos en el navegador, y el arreglo es `queryClient.clear()` al cerrar e iniciar sesión.
2. **H-01 (alcance de AUD-009):** es una decisión de producto, no código. Según lo que se decida, saldrían tareas en productos, almacenes y órdenes.
3. **H-06 (test del PDF por contenido):** es barato y protege la regresión del P1 de AUD-015.

## 5. Puntos fuertes

- **El rol sale de la base y no del token ni de la petición.** `requireAuth` recarga el usuario en cada llamada (`Stockly-B/src/shared/middlewares/auth.middleware.ts:17-38`).
- **El recorte de importes se hace por construcción, no por ocultación.**
  - Las claves no existen, no van a cero (`Stockly-B/src/modules/reports/reports.service.ts:270-278,826-838`).
  - `getSummary` ni siquiera calcula los importes.
  - El CSV omite las columnas.
  - El contrato los declara `.optional()`, y el front deriva `conImportes` de la respuesta, no de suponer el rol.
- **Invitación sin asignación masiva.**
  - `invitedById` sale de `req.userId`.
  - El validador solo admite `name`, `email` y `role`.
  - La respuesta no expone ni el id ni el correo de quien invita.
  - El cuerpo del correo escapa nombre, invitador y negocio.
- **Tokens de verificación y de restablecer bien hechos.**
  - Son de 256 bits y se guarda su SHA-256.
  - Caducan.
  - Restablecer revoca el refresh token.
  - La rotación del refresh detecta reutilización.
- **Enumeración de cuentas cerrada** en `register`, `resend-verification` y `forgot-password`, que dan respuestas idénticas.
- **Migración mínima y segura:** columna anulable, `ON DELETE SET NULL`, con el porqué en el SQL.
- **Contrato B → F al día:** se comparó el generador con `api.generated.ts` sin escribir nada, y coinciden.
- **`/reports/attention`:** sustituye cuatro peticiones por una, con conteos y `LIMIT`, y está medido bajo carga (`docs/rendimiento.md` §17).
- **Tests que prueban comportamiento:**
  - validan contra los esquemas del contrato;
  - comprueban la cabecera y la fila exactas del CSV;
  - comprueban que el correo escapa el HTML;
  - comprueban que el login rechaza la cuenta pendiente.
  - No hay `skip` ni `only` olvidados.
- **Accesibilidad de las pantallas de acceso:**
  - el foco va al `h1` y el título de la pestaña cambia (`enfocarTitulo`, `useTituloDePantalla`);
  - los avisos usan `role="status"` y los errores `role="alert"`;
  - los errores de campo se enlazan con `aria-describedby`;
  - los objetivos táctiles son de 44 px;
  - el combobox de zona horaria sigue el patrón ARIA 1.2;
  - `--color-foreground-muted` sube a 5,40:1 sobre blanco.

## 6. Descartados tras verificación

| Propuesto | Por qué se descartó | Evidencia |
|---|---|---|
| Inyección de cabeceras en el asunto del correo de invitación (`Stockly-B/src/shared/lib/nodemailer.ts:196`, el nombre del invitador y el del negocio van sin escapar) | `nodemailer` 10.3.1 sustituye `\r` y `\n` por espacios en las cabeceras no estructuradas, así que no se puede inyectar otra cabecera. El cuerpo sí escapa el HTML | Lectura del código instalado de `nodemailer` (área 2). Pendiente de confirmar enviando un correo con caracteres especiales (§10) |

## 7. Hipótesis por verificar

Todas son de severidad probable Media o Baja. Ninguna se convierte en tarea por la profundidad rápida.

| ID | Sospecha | Ubicación | Qué haría falta |
|---|---|---|---|
| H-01 | **Importes que siguen llegando a todos los roles por otras rutas.** `GET /reports/expiring` da valor a coste, y está declarado como decisión abierta en `CONTEXTO.md` §6. Sin documentar: `costPrice` en `GET /products` y `/products/:id`, `/products/:id/cost-history`, `costValue` en `/warehouses/summary` y los totales de `/sale-orders` y `/purchase-orders`. Con ellos, un no-ADMIN reconstruye márgenes y ventas | `Stockly-B/src/modules/reports/reports.caducidades.ts:89`, `Stockly-B/src/modules/products/product.service.ts:228` | **Decisión del propietario:** ¿AUD-009 vale para cualquier importe o solo para el informe? Si vale para todos, sería Alto en esos módulos |
| H-02 | **Caché del cliente sin vaciar al cerrar sesión.** `useLogout` y `useLogin` solo tocan la clave `user`. `["reports"]` y `["reports","period",…]` no llevan usuario. `staleTime` es 60 s y `gcTime` 5 min. Un no-ADMIN que entre en la misma pestaña poco después podría ver las cifras del ADMIN | `Stockly-F/src/modules/auth/hooks/useLogout.ts`, `Stockly-F/src/shared/lib/queryClient.ts:1` | En el navegador: entrar como ADMIN, abrir `/reports`, cerrar sesión, entrar como WAREHOUSE y abrir `/reports` |
| H-03 | **Pre-secuestro de cuenta.** Alguien registra el correo de otra persona con su propia contraseña. Si esa persona confirma el correo (le llega el enlace) y un ADMIN asigna rol a la cuenta pendiente, quien registró entra con su contraseña. Es anterior al diff (registro de AUD-014, 2026-11-09) | `Stockly-B/src/modules/auth/auth.service.ts:31-70` | Exige dos acciones de terceros, de ahí Medio. Mitigaciones posibles: no confirmar sin contraseña nueva, o enseñar al ADMIN que la cuenta se registró sola |
| H-04 | **Desfase de versiones al restablecer.** Si F se despliega antes que B, `useResetPassword` desestructura `data.data` indefinido y falla después de guardar la contraseña y consumir el token | `Stockly-F/src/modules/auth/hooks/useResetPassword.ts` | Tolerar el campo ausente. El orden de despliegue del proyecto (contrato primero en B) lo hace improbable |
| H-05 | **`resetPassword` no consume el token de forma atómica** (`findFirst` y luego `update where id`): dos envíos simultáneos con el mismo enlace pasan los dos. Impacto despreciable, porque quien tiene el token ya puede restablecer | `Stockly-B/src/modules/auth/auth.service.ts:242` | `updateMany` condicionado al hash del token. Bajo |
| H-06 | **El PDF sin importes no se prueba por contenido.** El test del no-ADMIN solo comprueba el 200 y `%PDF-`. CSV y PDF solo se prueban con WAREHOUSE | `Stockly-B/src/tests/informe-periodo.test.ts` | Extraer el texto del PDF y comprobar que no lleva importes |
| H-07 | **No hay test de que `invitedById` del body se ignora.** El código lo garantiza hoy | `Stockly-B/src/tests/invitacion.test.ts` | Un test de regresión |
| H-08 | **Mutaciones sin `networkMode: "always"`.** Sin red, quedan en pausa con el botón girando | `Stockly-F/src/shared/lib/queryClient.ts:1` | Probar sin red |
| H-09 | **Diferencias de tiempo en `login`.** Sin usuario no se calcula ningún hash, así que el tiempo distingue cuentas | `Stockly-B/src/modules/auth/auth.service.ts:115` | Medir tiempos. Medio o Bajo |
| H-10 | **Tokens en la URL de las pantallas del front**, que pueden quedar en el historial y en los registros del servidor | `Stockly-F/src/modules/auth/components/VerifyEmailPage.tsx:30` | Revisar `Referrer-Policy` y el registro de accesos del despliegue |
| H-11 | **Accesibilidad menor**, ninguna un bloqueo A/AA, todo pendiente de navegador o lector de pantalla: `aria-expanded={false}` fijo en el botón de fechas; el combobox no anuncia el número de resultados ni admite Home/End; el pie `sticky` de `ProductDetailModal` puede tapar el foco (2.4.11); las regiones vivas se montan ya con texto | `Stockly-F/src/modules/reports/components/InformePorPeriodoPage.tsx:273` y otras (`trabajo/hallazgos/05-accesibilidad.md`) | Recorrido con teclado y NVDA |

## 8. Re-auditoría

- **Nuevos:** 0 hallazgos. 11 hipótesis.
- **Ya conocidos:** H-01, solo la parte de `/reports/expiring`, ya documentada en `CONTEXTO.md` §6.
- **Regresiones:** ninguna.
- **Cerradas en falso:** ninguna. Se comprobaron en el código `AUD-010` (`/reports/attention`), `AUD-014` (`pendingApproval`, enumeración), `AUD-015` (importes por rol en tres formatos), `AUD-019` (filtro de caducado en el servidor) y `AUD-020` (migración e invitación).

## 9. Línea base y herramientas

Detalle en `trabajo/linea-base.md`. Herramientas: node v24.22.3, pnpm 12.4.1 y git 2.56.1.

| Repo | Comando | Resultado |
|---|---|---|
| B | `pnpm run check` | OK |
| B | `pnpm test` (`Stockly_test` local) | 1.899 pasan, 0 fallan, 0 omitidas (3 min 14 s) |
| F | `pnpm run check` | OK |
| F | `pnpm run lint` | OK, 0 errores |
| F | `pnpm run test:run` | 1.182 pasan, 1 omitida a propósito (`frescura.test.ts`, par `skipIf`) (53 s) |

`git status` antes y después: limpio en los dos repositorios, salvo esta carpeta.

**`validar.sh` de la skill** salió con 8 errores, todos por formato y no por contenido:
- Lee las tareas como `### AUD-NNN` o `- [ ] **AUD-`, pero este ROADMAP guarda las cerradas como filas `| AUD-NNN |`, un esquema que se conserva por acuerdo. El recuento del propio ROADMAP, `grep -c '^| AUD-[0-9]* |'`, da 20 cerradas y 0 abiertas, lo mismo que el índice. Siguiente ID libre: AUD-021.
- Espera `CONTEXT.md`, y el proyecto usa `docs/CONTEXTO.md`.
- Los avisos de correos y fechas relativas están en líneas anteriores a esta auditoría.

## 10. Zonas no cubiertas

- **Verificación en ejecución:** no se hizo en ningún área, por el preset `pr`. Para completarla haría falta levantar B y F en local. Pendientes concretos:
  - H-02, la caché;
  - las cookies (`COOKIE_SECURE`, `COOKIE_SAMESITE`), la CSP y `Referrer-Policy` del servidor del front;
  - `trust proxy` frente a los limitadores;
  - el PDF de un no-ADMIN, a ojo;
  - el e2e completo con el subtítulo cambiado;
  - el recorrido con teclado y lector de pantalla;
  - el asunto del correo con caracteres especiales;
  - `ON DELETE SET NULL` con datos reales.
- **Dependencias (SCA):** no se ejecutó `pnpm audit` ni `pnpm run auditoria`. La respuesta de la Fase 0 fue ambigua y la herramienta envía nombres y versiones al registro de npm. Se puede pedir aparte.
- **Secretos en el historial:** no se escaneó, porque no se acordó ninguna herramienta.
- **Fuerza bruta distribuida:** el límite de `login` es por IP (`Stockly-B/src/shared/middlewares/rateLimiter.middleware.ts:41-48`) y no bloquea por cuenta. Es anterior al diff y no se tocó en estos commits.
- **`POST /auth/verify-email` y `POST /auth/refresh`** no tienen limitador propio. Es anterior al diff y del área 3, que está excluida.
- **Áreas excluidas:** 1, 3, 4, 6 y 9 a 14.
- **ISO/IEC 25010:2023:** quedan sin cubrir la eficiencia (área 3), la compatibilidad, la flexibilidad y la mantenibilidad del código (áreas 1 y 9), por quedar fuera del preset `pr`. La seguridad, la fiabilidad (7), la adecuación funcional (8) y la capacidad de interacción (5) se cubren dentro del diff.

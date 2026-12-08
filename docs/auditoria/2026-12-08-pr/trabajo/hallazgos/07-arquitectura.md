# Área 07 · Arquitectura, datos y resiliencia · hallazgos provisionales

Revisado: alcance `pr` (diff frente a `main~3`, B desde `62c7024`, F desde `780ed11`), profundidad rápida (solo Crítico y Alto).
- Leído entero: `prisma/migrations/20261119120000_aud_020_quien_invita/migration.sql`; el diff de `prisma/schema.prisma`, `src/contratos/api.ts`, `reports.controller.ts`, `reports.service.ts` (`getPeriod`, `getPeriodProducts`, `getAttention`), `reports.pdf.ts`, `auth.service.ts` (`checkResetToken`, `resetPassword`, `findByResetToken`), `users.service.ts` (`invite`), `nodemailer.ts` (`sendInvitationEmail`), `swagger*.ts`, `load/*`; `reports.caducidades.ts` (`informe`, como llamado por `getAttention`); `reports/index.ts`.
- Leído por diff: `queryClient.ts`, `ReintentoEnLinea.tsx`, `useResetPassword.ts`, `estadoDeAcceso.ts`, `LoginPage.tsx`, `ResetPasswordPage.tsx`, `InformePorPeriodoPage.tsx`, `DashboardPage.tsx`, `useReports.ts`, `useLogout.ts` y `axios.ts` (por contexto).
- Por muestra o no abierto: el resto de componentes de F del diff (`SelectorDeZonaHoraria`, `ReportsPage` salvo la lógica de importes, `ProductDetailModal`, etc., son UI y quedan para áreas 5 y 6), los tests, i18n, CHANGELOG/ROADMAP (solo para contrastar `CONTEXTO.md` §6) y `docs/rendimiento.md` §17 (leído el diff).
- Línea base: `trabajo/linea-base.md` no existía al empezar; no se cruzó con hotspots.
Herramientas ejecutadas: ninguna externa. Comprobación de frescura del contrato con `contenidoGenerado()` de `scripts/generar-contratos.js` (solo lectura, sin escribir): resultado `fresco: true`, `api.generated.ts` de F es byte a byte lo que generaría `api.ts` actual. No se ejecutó `pnpm contratos:generar` (escribe en F). Skills de apoyo: ninguna.
Modelo: Sonnet 5.5 (`claude-sonnet-5-5`) · esfuerzo high.

## Hallazgos

Ninguno de severidad Crítica o Alta en el alcance revisado (profundidad rápida). Los puntos del foco se comprobaron y quedan resueltos o sin defecto de ese nivel:

- **Migración AUD-020:** columna `invitedById TEXT` anulable (sin pérdida de datos, sin relleno), FK a `users(id)` con `ON DELETE SET NULL ON UPDATE CASCADE`, coincide con `onDelete: SetNull` de `schema.prisma`. Borrar a quien invitó deja la invitación en «te han invitado» (código y contrato lo prevén: `if (!quien) return { email }`). Aditiva, reversible con un `DROP CONSTRAINT/COLUMN`; marca de tiempo posterior a la última migración. Sin índice sobre `invitedById`: la tabla `users` es pequeña y no hay borrado de usuarios en la aplicación (solo el `deleteMany` de retirada de una invitación fallida y `limpiar()` del seed, que borra todos), así que no es un defecto. No hay tabla nueva, `limpiar()` no necesita cambios.
- **Contrato B ↔ F:** `api.generated.ts` coincide con `api.ts` (ver arriba). `enlaceDeRestablecerSchema.invitation`, `contrasenaRestablecidaSchema` y los importes `.optional()` están declarados y los usa el swagger (`swagger.esquemas.ts`, `swagger.ts`, `swagger.paths.ts`) y los tests (`informePorPeriodoSchema.parse`, `contrasenaRestablecidaSchema.parse`). `ACCOUNT_PENDING_APPROVAL` está en `CODIGOS_DE_ERROR`.
- **Recorte de importes por rol (AUD-015):** consistente en los tres formatos y con fallo cerrado: `conImportes = req.userRole === "ADMIN"` (`reports.controller.ts:48`); JSON lo recorta `getPeriod` en `totals`, `byMonth`, `byCategory` y `byProduct`; CSV omite las columnas (`:58-67`); PDF se renderiza desde el mismo objeto ya recortado y sin importes pinta solo unidades (`reports.pdf.ts`). El CSV se genera a partir de `getPeriodProducts`, que sí trae los importes, pero el controlador solo emite las dos columnas permitidas. Tests de B cubren JSON, CSV y PDF para WAREHOUSE/USER/SELLER. Matiz menor (no es Alto): las listas siguen ordenadas por ventas (comentario del servicio), así que un no-ADMIN ve el ranking por importe sin las cifras; se asume aceptable.
- **`GET /reports/attention` (AUD-010):** sin importes (`productoBajoStockSchema` no lleva ninguno), cinco consultas en paralelo con `count` y un `LIMIT 20`, sin N+1. Reutiliza `caducidadesService.informe({limit:"1"})`, que paginada y con el filtro del servidor (AUD-019) es coherente: `meta.total` refleja el filtro `expired`, el `summary` no. Medido en `docs/rendimiento.md` §17.
- **`resetPassword`/`pendingApproval` (AUD-014):** la contraseña, la verificación y la revocación de sesiones van en un solo `update` atómico; el aviso a los ADMIN es accesorio y su fallo se traga con registro (`avisarSiEsperaAprobacion`), así que no deja la cuenta a medias.
- **Front, estados de fallo:** `networkMode: "always"` evita el esqueleto eterno de las consultas sin red; `InformePorPeriodoPage` distingue carga, fallo sin datos (`ErrorDeCarga`), fallo con datos viejos (`ReintentoEnLinea` + hora) y desfase (`isPlaceholderData` bloquea exportar). `ReintentoEnLinea` es la extracción literal del componente que ya estaba en `DashboardPage`.

## Matriz de autorización
No aplica (área 7).

## Hipótesis por verificar

1. **Caché de TanStack sin vaciar al cerrar sesión: importes de ADMIN visibles al siguiente usuario de la misma pestaña.** `useLogout` solo hace `removeQueries({ queryKey: queryKeys.user })` y navega sin recargar (`Stockly-F/src/modules/auth/hooks/useLogout.ts:17`); `useLogin` solo invalida `user`. Las claves `["reports"]` y `["reports","period",consulta]` no llevan rol ni usuario (`useReports.ts`), y `ReportsPage` e `InformePorPeriodoPage` deciden si pintan importes por la **presencia** del campo en los datos (`totales?.salesRevenue !== undefined`). Si un ADMIN cierra sesión y un WAREHOUSE/USER/SELLER entra en la misma pestaña antes de que caduquen los datos en caché (gcTime por defecto, 5 min, y `staleTime` 30 s: dentro de ese margen no se vuelve a pedir), vería las cifras de ADMIN que AUD-009/AUD-015 quieren recortar. Solo el camino de 401 recarga la página (`axios.ts:98,110`). Severidad probable Media (dispositivo compartido, ventana corta, cifras de negocio y no datos personales), por eso no se eleva a hallazgo en profundidad rápida. Lo confirmaría: en ejecución, ADMIN abre Reportes, cierra sesión, entra WAREHOUSE y abre Reportes sin recargar. Arreglo probable: `queryClient.clear()` en el `onSuccess` de logout (y en el login).
2. **Desfase de versiones entre B y F en el restablecer contraseña.** `AuthAPI.resetPassword` devuelve `data.data` y `useResetPassword` desestructura `({ pendingApproval })` (`useResetPassword.ts`). Si F se despliega antes que B, `data.data` es `undefined`, el `onSuccess` lanza, la mutación acaba en error y el usuario ve un fallo con la contraseña ya guardada y el token consumido (un reintento da `INVALID_OR_EXPIRED_TOKEN`). El sentido inverso (B antes que F) es compatible. Lo confirmaría saber si hay despliegue coordinado de los dos repositorios. Arreglo: `data.data?.pendingApproval ?? false`.
3. **`resetPassword` no consume el token de forma atómica** (`auth.service.ts`: `findByResetToken` y después `update where id`, sin condición sobre `resetToken`): dos envíos simultáneos con el mismo enlace pasan los dos. Solo lo puede hacer quien tiene el enlace, así que el impacto es bajo; se anota por si el área 2 quiere `updateMany where { id, resetToken: hash }`.
4. **Mutaciones sin `networkMode: "always"`** (`queryClient.ts` solo lo pone en `queries`): sin red, una mutación queda en pausa y su botón girando, el mismo síntoma que el comentario dice haber corregido para las consultas. Verificar en ejecución con la red cortada (guardar la contraseña, enviar una venta). Severidad probable Media.

## Pendiente de verificar en ejecución
- Hipótesis 1 y 4 (arriba).
- Aplicar la migración `20261119120000_aud_020_quien_invita` sobre `Stockly_carga` / una copia con datos reales y comprobar que `ON DELETE SET NULL` funciona borrando un invitador (no hay borrado de usuarios en la aplicación, solo vía SQL).
- Que `Stockly_test` tenga la migración aplicada con su SQL (regla del proyecto); no se pudo comprobar la base.

## Para escalar
Nada que exija otra pasada con más capacidad en esta área. (Si el área 2 revisa el consumo no atómico del token, ver hipótesis 3.)

## Puntos fuertes
- El contrato B → F se copia con generador y existe test de frescura en ambos repos; en esta revisión está al día.
- Migración mínima y segura (anulable, `SET NULL`), con el porqué en el SQL y en el esquema.
- El recorte de importes quita las claves en lugar de poner ceros, falla cerrado para cualquier rol que no sea ADMIN y se declara `.optional()` en el contrato; el front deriva `conImportes` de la respuesta y no de una suposición de rol.
- `getAttention` sustituye cuatro peticiones por una, con conteos y `LIMIT`, y se midió bajo carga (`docs/rendimiento.md` §17) con resultados incómodos incluidos.
- Los estados de fallo del informe por periodo no dejan nunca cifras de otro periodo sin marcar ni permiten exportarlas.

## Para otras áreas
- **Área 2 (autorización, fuga a no-ADMIN):** `GET /reports/expiring` sigue devolviendo valor a coste (`unitCost`, `costValue`, `expiredCostValue`, `expiringCostValue`) a todos los roles (`PERMISOS["GET /reports/expiring"] = TODOS`, `src/contratos/api.ts:173`; campos en `:787-820`). `CONTEXTO.md` §6 y el ROADMAP lo declaran como pendiente de decisión, no como defecto nuevo; se anota por la regla «importes solo ADMIN». Y `GET /reports/attention` es `TODOS` pero sin importes: correcto.
- **Área 2:** hipótesis 3 (token de restablecer no atómico) e hipótesis 1 (caché del cliente tras cerrar sesión), que también toca el área 5/6 (estado del cliente).
- **Área 1:** `getPeriod` calcula los importes y los quita después con `quitar`, a diferencia de `getSummary({ conImportes })`, que ni los consulta. Es correcto y no filtra, pero no sigue el mismo patrón que AUD-009.

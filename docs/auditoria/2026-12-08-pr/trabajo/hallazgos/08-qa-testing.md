# Área 08 · QA y testing · hallazgos provisionales
Revisado: leídos completos los diffs de `invitacion.test.ts`, `auth.test.ts` (AUD-014), `informe-periodo.test.ts` (AUD-015), `optional-services.test.ts`, `reports.controller.ts`, `users.controller.ts` y el SQL de la migración. Por muestra: `reports.pdf.ts`, `InformePorPeriodo.test.tsx` y `VerifyEmailPage.test.tsx` (solo líneas añadidas) y el diff de `e2e/flows.spec.ts`. `pantallasDeAcceso.test.tsx` y el resto de tests de F no se abrieron. No se abrió ningún `.env`. No se ejecutó ningún test (profundidad rápida y línea base verde).
Herramientas ejecutadas: ninguna (solo lectura con grep y git diff).
Modelo: Sonnet 5.5 (claude-sonnet-5-5) · esfuerzo medium.

## Hallazgos
Ninguno de severidad Crítica o Alta (profundidad rápida). Las rutas de dinero y autenticación del diff tienen pruebas con aserciones de comportamiento.

Respuestas al foco:
1. **Recorte de importes (AUD-015).** Hay tests que fallarían si se rompe. El JSON se prueba con `WAREHOUSE`, `USER` y `SELLER`, que son los roles reales con acceso: `GET` devuelve 200 y se comprueba que no hay `salesRevenue` ni `purchaseAmount` en totales, meses, categorías y productos. El CSV se prueba con la cabecera y la fila exactas, pero solo con `WAREHOUSE`. ADMIN sí recibe los importes. El PDF solo se prueba con `WAREHOUSE` y solo comprueba la firma `%PDF-` (ver H-1). El caso F «sin importes» busca el texto `$` y las cabeceras de columna, y es válido.
2. **Cuenta pendiente al restablecer (AUD-014).** Está bien cubierta. Hay un caso con rol `PENDING` que espera `pendingApproval: true` y comprueba que el login sigue devolviendo `ACCOUNT_PENDING_APPROVAL`. El caso normal espera `false`. Ambos validan contra el schema de contrato.
3. **`invitedById` desde el body.** El controlador solo desestructura `name`, `email` y `role`, y `invitedById` sale de `req.userId`. El test comprueba que se guarda con el id del admin y que no sale en la respuesta. Ningún test envía `invitedById` en el body para probar que se ignora (ver H-2).
4. **Test omitido en F.** Es `src/tests/contratos/frescura.test.ts:47` y `:60`, un par `it.skipIf(!hayBackend)` / `it.skipIf(hayBackend)`. Uno de los dos se omite siempre, por diseño: compara el contrato con el repo hermano si existe. Está justificado. Mientras la comprobación contra el backend esté en el otro lado del par, la omisión no es un hueco. Conviene confirmar que `verify.yml` de F hace checkout del backend; si no, la frescura del contrato no se comprueba en CI (H-3).
5. **e2e.** `e2e/flows.spec.ts` cubre el informe por periodo, solo para ADMIN, y el diff solo ajusta un texto de subtítulo. No hay e2e del flujo de invitación (AUD-020), del restablecer con cuenta pendiente (AUD-014) ni del informe con un rol no ADMIN. Los `test.skip` por proyecto (líneas 50, 1238 y 1287) son condicionales y están justificados.
6. **Migración (AUD-020).** CI (`Stockly-B/.github/workflows/verify.yml:66-72`) crea `Stockly_test` y ejecuta `prisma migrate deploy`, así que ahí queda cubierto. En local, CLAUDE.md pide ejecutar el SQL a mano. No hay ningún script que detecte la deriva, pero un test que use la columna `invitedById` fallaría de inmediato en una base sin migrar. Es riesgo bajo (H-4).

No se vieron `skip`, `only`, `xit` ni `todo` olvidados en los tests de B ni de F.

## Matriz de autorización
No aplica.

## Hipótesis por verificar
- **H-1 · El PDF sin importes no se prueba por contenido.** `informe-periodo.test.ts` (test «el PDF de quien no es ADMIN también sale, en unidades») solo comprueba estado 200 y los bytes `%PDF-`. Si `reports.pdf.ts` volviera a pintar importes, ese test seguiría pasando. El servicio ya quita los importes (`sinImportes`) antes del PDF, así que el riesgo es bajo y acotado. Confirmaría o descartaría una extracción de texto del PDF, o un test unitario de `reports.pdf.ts` con `conImportes` falso. Severidad posible: Medio.
- **H-2 · No hay test de que `invitedById` del body se ignora.** Habría que enviar `invitedById: <otro id>` en `POST /users` y comprobar que se guarda el id del admin que invita. La lectura estática ya lo garantiza, porque el controlador no lo toma del body. Falta la regresión. Severidad posible: Bajo.
- **H-3 · Frescura del contrato en CI de F.** Hay que comprobar si `Stockly-F/.github/workflows/verify.yml` hace checkout del backend. Si no lo hace, `hayBackend` es falso y solo corre la rama que omite la comprobación.
- **H-4 · Migración local a mano.** Sin chequeo automático de que `Stockly_test` local está al día. Un script de `pretest` con `prisma migrate status` lo detectaría. En CI no hay problema. Severidad posible: Bajo.
- **H-5 · Cobertura de roles en CSV y PDF.** CSV y PDF se prueban solo con `WAREHOUSE`. Los roles `USER` y `SELLER` quedan cubiertos solo en JSON. Es el mismo código por rol (`req.userRole === "ADMIN"`), así que el riesgo es mínimo.

## Pendiente de verificar en ejecución
- Abrir el PDF del informe por periodo con una cuenta no ADMIN y comprobar a ojo que no hay columnas ni totales de dinero (H-1).
- Comprobar que el e2e completo pasa con el ajuste de subtítulo de AUD-015 (`pnpm test:e2e:full`). No estaba en la línea base.

## Para escalar
Nada.

## Puntos fuertes
- Los tests de AUD-014, AUD-015 y AUD-020 validan la respuesta contra los schemas de contrato (`contrasenaRestablecidaSchema`, `informePorPeriodoSchema`), no solo contra estados HTTP.
- Comprueban comportamiento real: la cabecera y la fila exactas del CSV, que el correo escapa el HTML (`&lt;López&gt;`), que el correo de quien invita no se filtra, y que el login rechaza a la cuenta pendiente.
- Los tests de la invitación usan datos sintéticos y `afterEach` limpia `businessName`.
- CI migra `Stockly_test` con `migrate deploy` y corre e2e.
- No hay `skip` ni `only` olvidados.

## Para otras áreas
Nada.

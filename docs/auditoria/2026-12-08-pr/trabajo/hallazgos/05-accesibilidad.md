# Área 5 · Accesibilidad y semántica · hallazgos provisionales
Revisado (profundidad rápida, solo Crítico y Alto). **Enteros:** `SelectorDeZonaHoraria.tsx`, `LoginPage.tsx` (con `EsperaDeAprobacion`), `MarcoDeAcceso.tsx`, `EnlaceCaducado.tsx`, `RegisterPage.tsx`, `ResetPasswordPage.tsx`, `VerifyEmailPage.tsx`, `ReintentoEnLinea.tsx`, `AnuncioDeRuta.tsx`, `useTituloDePantalla.ts`, `Spinner.tsx` y `clasesDeMarco.ts`. **Solo el diff:** `CustomerDetailPage`, `DashboardPage`, `ProductDetailModal`, `PurchaseOrdersPage` y `SaleOrdersPage`. **Por muestra** (diff filtrado por atributos ARIA, ids y botones): `InformePorPeriodoPage`, `MargenRealizado`, `ReportsPage`, `InventoryCountsPage` y `CaducidadesPage`. **De `index.css`** solo se leyó el cambio de `--color-foreground-muted`. No se abrió nada más.
Herramientas ejecutadas: `git diff`, `grep` y un cálculo de contraste en Python. No se usaron skills de apoyo.
Modelo: Sonnet 5.5 (claude-sonnet-5-5) · esfuerzo medium.

## Hallazgos
Ninguno Crítico ni Alto en lo revisado.

## Matriz de autorización
No aplica.

## Hipótesis por verificar
- **Combobox de zona horaria (`SelectorDeZonaHoraria.tsx`)**. El patrón ARIA 1.2 es correcto: `role=combobox` en el `input`, `aria-expanded`, `aria-controls`, `aria-activedescendant`, `listbox` con `option` y `aria-selected`, foco que se queda en el campo, flechas, Enter y Escape. Posibles puntos menores (Medio o Bajo, no se reportan en profundidad rápida):
  - no hay anuncio del número de resultados ni de «sin resultados» (el `li` va con `role="presentation"` y sin región viva);
  - no hay Home, End, PageUp ni PageDown;
  - `aria-selected` marca la zona guardada y no la activa, lo cual es válido;
  - el elemento `hidden` con `aria-controls` es aceptable.
- **`EsperaDeAprobacion`**. El `h1` recibe el foco con `tabIndex=-1` al montarse (`MarcoDeAcceso` `enfocarTitulo`). El título de la pestaña cambia con `useTituloDePantalla`. «Volver» llama a `login.reset()` y se vuelve a montar el formulario con `autoFocus` en el correo o la contraseña. La consecuencia es que el foco no se pierde. El `role="status"` dentro de un contenedor recién montado quizá no se anuncie, pero lo cubre el foco en el `h1`. Hay que confirmarlo con lector de pantalla.
- **Aviso de error del login (`AvisoDeAcceso`)** con `role="alert"` y el de info con `role="status"`. Ambos se montan junto con su contenido; algunos lectores de pantalla no anuncian regiones insertadas ya con texto. Verificar en NVDA y VoiceOver.
- **`ReintentoEnLinea`**. Usa `aria-disabled` y `aria-busy` sin `role=status` propio, así que no hay anuncio explícito de «reintentando». Menor.
- **`InformePorPeriodoPage`**. Botón fantasma con `aria-expanded={false}` y `aria-controls="periodo-fechas"` fijo en el código (línea 273). Si el botón nunca cambia el estado, o el panel no está en el DOM cuando está cerrado, se anuncia un control engañoso. Comprobar con el código completo.

- **Pantallas de acceso restantes (lectura completa, sin bloqueos).** `EnlaceCaducado`, `VerifyEmailPage` (éxito, error y caducado) y `ResetPasswordPage` (invitación) llevan el foco al `h1` y cambian el título de pestaña. `RegisterPage` lleva el foco al bloque «Revisa tu correo» y, con «Corregir el correo», al campo. Los errores de campo se asocian por `aria-describedby`. Los botones y enlaces tienen nombre y 44 px táctiles. Dudas menores: la carga (`Spinner`) con `role=status` anuncia «Cargando…» pero sin foco; en `RegisterPage` el `h1` de éxito no recibe el foco, sino un `div` dentro de `role=status`, lo que puede leerse doble.
- **`ProductDetailModal`**: el pie `sticky` con acciones podría tapar el elemento enfocado al tabular (WCAG 2.4.11, foco no oculto). Medio como mucho; comprobar en ejecución.
- **Tablas en móvil** (`CustomerDetailPage`, `PurchaseOrdersPage`, `SaleOrdersPage`): se ocultan columnas con `hidden md:table-cell`, así que en móvil esa información no es accesible a nadie. Es un cambio de diseño y no un bloqueo A/AA.

## Pendiente de verificar en ejecución
- Recorrido con teclado del login → espera de aprobación → volver: orden de foco y foco visible en el `h1` (`outline-none`; el foco programático en un `h1` no necesita indicador, pero habría que verlo).
- Anuncio con NVDA o VoiceOver de `role=status` y `role=alert` en las pantallas de acceso, del cambio de título de pestaña y de la región `aria-live` de `AnuncioDeRuta`. Esta región solo cambia de texto si lo hace `titulo`.
- Combobox de zona: Tab y Shift+Tab con la lista abierta (el `onBlur` cierra), y comportamiento con lector de pantalla en el listado de 60 opciones con ventana móvil.
- Tablas alternativas de los gráficos: que `aria-hidden` en el gráfico y la tabla con `aria-labelledby` den la lectura esperada.
- Contraste real en tema oscuro de los colores `info`, `info-surface` y `foreground-muted`, y objetivos táctiles de 44 px en móvil.

## Para escalar
Nada.

## Puntos fuertes
- Contraste de `--color-foreground-muted` en claro: `#5f6b7e` sobre `#ffffff` = **5,40:1**, que coincide con lo anotado en el CSS (5,4:1). Sobre `surface-muted` `#f2f3f4` queda en torno a 4,9:1, como dice el comentario, aunque no lo recalculé. Cumple AA (4,5:1). `--color-info` `#1d4ed8` indica 6,7:1; no recalculado.
- Gestión del foco y del título en pantallas que cambian dentro de la misma ruta (`enfocarTitulo`, `useTituloDePantalla`, `AnuncioDeRuta`), con separación entre cambio de título y navegación real.
- Avisos con `role=status` para lo informativo y `alert` solo para errores. Los errores de campo se asocian por `aria-describedby` y `aria-invalid`.
- Botones con nombre accesible: el de mostrar contraseña lleva `aria-label` con el nombre del campo y `aria-pressed`; los iconos decorativos van con `aria-hidden`.
- Objetivos táctiles de 44 px con `CLASES_ENLACE_SUELTO` y `min-h-11` (WCAG 2.5.8 con margen).
- Tablas con `th scope="col"`, `aria-labelledby` de la sección y gráficos `aria-hidden` con tabla equivalente; `aria-busy` en el estado desfasado.

## Para otras áreas
Ninguno.

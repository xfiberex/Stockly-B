# Línea base · 2026-12-08

| Repo | Commit | Rama | Árbol | Base del diff |
|---|---|---|---|---|
| Stockly-B | `1b29a47` | main | limpio | `62c7024` (29 archivos, 18.581 líneas con lockfile y docs) |
| Stockly-F | `d552021` | main | limpio | `780ed11` (37 archivos, 16.450 líneas con generado y docs) |

Herramientas: git 2.56.1, node v24.22.3, pnpm 12.4.1.

## Comandos (los documentados en package.json; ninguno escribe en el código)

| Repo | Comando | Resultado | Duración |
|---|---|---|---|
| B | `pnpm run check` (tsc --noEmit, app y seed) | OK, exit 0 | — |
| B | `pnpm test` (jest, contra `Stockly_test` en localhost) | 74/74 suites, **1899 pasan**, 0 fallan, 0 omitidas | 3 min 14 s |
| F | `pnpm run check` (tsc -b) | OK, exit 0 | — |
| F | `pnpm run lint` (eslint, sin --fix) | OK, exit 0 | 14 s |
| F | `pnpm run test:run` (vitest) | 98/98 archivos, **1182 pasan**, 1 omitida (1183) | 53 s |

No se ejecutó: `pnpm verify` completo (incluye `migrate deploy`, build y smoke: fuera del preset `pr`), `test:e2e` (Playwright, exige entorno levantado), `pnpm audit` / `pnpm run auditoria` (consulta el registro de npm; el usuario no lo confirmó).

`git status --porcelain` antes y después: B y F limpios salvo `docs/auditoria/2026-12-08-pr/` (la carpeta de esta auditoría).

## Inventario (linea-base.sh)
Ver la salida en la conversación de la Fase 0; datos clave: B 40.669 líneas de código sin generado, F 46.989. Hotspots de B: `src/contratos/api.ts`, `prisma/schema.prisma`, `auth.service.ts`, `nodemailer.ts`. Hotspots de F: i18n, `App.tsx`, `api.generated.ts`.

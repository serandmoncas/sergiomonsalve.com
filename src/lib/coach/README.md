# Coach de DiarIA (DI-102)

Bot de Telegram que acompaña el día. Rutas en `src/app/api/coach/`.
Este documento no contiene valores secretos.

## Variables de entorno (Vercel, production, `--sensitive`)

- `TELEGRAM_BOT_TOKEN`: token del bot (@BotFather).
- `TELEGRAM_CHAT_ID`: chat de Sergio con el bot.
- `TELEGRAM_WEBHOOK_SECRETO`: `secret_token` que Telegram envía al webhook.
- `COACH_CRON_SECRETO`: bearer con el que pg_cron llama a las rutas de momento.
- `COACH_ACTIVO`: interruptor; con `no` el coach se pausa.

## Despliegue, en este orden

1. Crear el bot en @BotFather, copiar el token y subirlo con
   `pbpaste | vercel env add TELEGRAM_BOT_TOKEN production --sensitive`.
2. Escribirle `/start` al bot. Con
   `curl -s "https://api.telegram.org/bot$(pbpaste)/getUpdates"` (token copiado
   otra vez) leer el `chat_id` y subirlo como `TELEGRAM_CHAT_ID`.
3. Generar `TELEGRAM_WEBHOOK_SECRETO` y `COACH_CRON_SECRETO` con
   `openssl rand -hex 32 | tee >(pbcopy) | vercel env add <NOMBRE> production --sensitive`,
   sin mostrarlos. El de cron también se guarda en el Vault de Supabase
   (SQL editor): `select vault.create_secret('<valor pegado>', 'coach_cron_secreto');`
4. Merge del PR de DiarIA y del sitio, con OK de Sergio. Esperar el despliegue Ready.
5. Registrar el webhook con `setWebhook`: `url=https://www.sergiomonsalve.com/api/coach/telegram`,
   `secret_token` y `allowed_updates=["message","callback_query"]`.
6. Aplicar `supabase/migrations/009_coach_cron.sql` en el SQL editor de Supabase.
7. Prueba en producción: llamar una vez a la ruta del arranque a mano con el
   secreto, tocar los botones y revisar el commit en `diaria-notas`. Después `/start`.
8. Una semana de uso, y se cierra DI-102.

## Horarios (pg_cron, en UTC; Bogotá no cambia de hora)

| Job | Cron | Hora en Bogotá |
|---|---|---|
| `coach-arranque` | `0 11 * * *` | 06:00 |
| `coach-bajon` | `30 18 * * *` | 13:30 |
| `coach-cierre` | `0 1 * * *` | 20:00 |

La URL usa `www.sergiomonsalve.com`: el dominio raíz responde 307 y pg_net no
sigue redirecciones en POST.

## Pausar

Poner `COACH_ACTIVO=no` en Vercel y redesplegar. Los jobs siguen llamando, pero
el coach no envía nada. Para apagar los jobs: `select cron.unschedule('coach-arranque');`
(igual con `coach-bajon` y `coach-cierre`); volver a aplicar la migración los recrea.

## Revisar los jobs

```sql
select jobname, schedule from cron.job where jobname like 'coach-%';
select * from cron.job_run_details order by start_time desc limit 10;
```

`job_run_details` muestra si la función corrió; la respuesta HTTP queda en
`net._http_response`.

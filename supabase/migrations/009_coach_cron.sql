-- Coach de DiarIA (DI-102): horarios con pg_cron y pg_net.
-- Tres momentos al día llaman a /api/coach/momento/<momento> del sitio.
-- El secreto NO va en este archivo: se lee del Vault al llamar, con el nombre
-- 'coach_cron_secreto' (crearlo antes con vault.create_secret).
-- Se puede correr dos veces: la función se reemplaza y cron.schedule con el
-- mismo nombre reemplaza el job.
-- Aplicar como el rol postgres (SQL editor). Si no puede crear las extensiones,
-- activar pg_cron y pg_net desde el dashboard de Supabase (Database > Extensions).
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Host con www, para evitar el 307 del dominio raíz.
CREATE OR REPLACE FUNCTION public.coach_llamar(momento text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  secreto text;
BEGIN
  IF momento IS NULL OR momento NOT IN ('arranque', 'bajon', 'cierre') THEN
    RAISE EXCEPTION 'coach_llamar: momento inválido: %', momento;
  END IF;

  SELECT decrypted_secret INTO secreto
  FROM vault.decrypted_secrets
  WHERE name = 'coach_cron_secreto'
  LIMIT 1;

  -- El secreto guardado puede traer un salto de línea al final (pegado desde la
  -- terminal): iría dentro de la cabecera y la ruta respondería 404 siempre.
  secreto := btrim(secreto, E' \t\r\n');

  IF secreto IS NULL OR secreto = '' THEN
    RAISE EXCEPTION 'coach_llamar: falta el secreto coach_cron_secreto en el Vault';
  END IF;

  PERFORM net.http_post(
    url := 'https://www.sergiomonsalve.com/api/coach/momento/' || momento,
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || secreto,
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
END;
$$;

-- Que no se pueda llamar por la API REST.
REVOKE ALL ON FUNCTION public.coach_llamar(text) FROM PUBLIC, anon, authenticated;

-- Horas en UTC; Bogotá (UTC-5) no cambia de hora.
-- Arranque 06:00, bajón 13:30, cierre 20:00 (hora de Bogotá).
SELECT cron.schedule('coach-arranque', '0 11 * * *', $$SELECT public.coach_llamar('arranque')$$);
SELECT cron.schedule('coach-bajon', '30 18 * * *', $$SELECT public.coach_llamar('bajon')$$);
SELECT cron.schedule('coach-cierre', '0 1 * * *', $$SELECT public.coach_llamar('cierre')$$);

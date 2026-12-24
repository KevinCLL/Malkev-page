-- Malkevnia · login del capitán y comentarios moderados
--
-- Verificación en dos pasos (TOTP) con códigos de recuperación, sesiones con última actividad,
-- registro de accesos al panel, remitentes de comentarios bloqueados y el motivo de cada spam.
-- Las contraseñas pasan a argon2id sin migración: las scrypt de antes se rehacen al entrar.

ALTER TABLE admin_users
  ADD COLUMN totp_secret         text,          -- clave base32; NULL = sin verificación en dos pasos
  ADD COLUMN totp_pending        text,          -- clave generada al activarla y aún sin confirmar
  ADD COLUMN totp_last_step      bigint,        -- último paso de 30 s usado: cada código vale una vez
  ADD COLUMN password_changed_at timestamptz NOT NULL DEFAULT now();

-- Códigos de recuperación de un solo uso (por si se pierde el móvil). Se guarda su sha256, nunca el código.
CREATE TABLE admin_recovery_codes (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    bigint NOT NULL REFERENCES admin_users (id) ON DELETE CASCADE,
  code_hash  text NOT NULL,
  used_at    timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, code_hash)
);

-- Sesiones: caducan a los 30 días o tras 7 sin usarse. `mfa`: se abrió con el segundo paso.
ALTER TABLE admin_sessions
  ADD COLUMN last_seen_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN ip_hash      text,
  ADD COLUMN mfa          boolean NOT NULL DEFAULT false;
CREATE INDEX admin_sessions_user ON admin_sessions (user_id);

-- Registro de accesos al panel (se guardan 90 días). `username` es lo que se escribió, recortado.
CREATE TABLE admin_login_events (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    bigint REFERENCES admin_users (id) ON DELETE CASCADE,
  username   text NOT NULL DEFAULT '',
  outcome    text NOT NULL CHECK (outcome IN ('ok', 'ok_recovery', 'password_ok', 'bad_password', 'bad_code', 'blocked')),
  ip_hash    text,
  user_agent text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX admin_login_events_recent ON admin_login_events (created_at DESC);

-- Remitentes bloqueados (por la huella de su IP): lo que manden entra directo como spam.
CREATE TABLE comment_blocks (
  ip_hash    text PRIMARY KEY,
  note       text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Por qué un comentario entró como spam (enlaces, palabra vetada, remitente bloqueado…).
ALTER TABLE comments ADD COLUMN spam_reason text;

-- Para los topes por remitente (cuántos lleva hoy) y para agrupar en la cola de moderación.
CREATE INDEX comments_sender ON comments (ip_hash, created_at DESC) WHERE ip_hash IS NOT NULL;

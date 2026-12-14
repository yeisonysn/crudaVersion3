#!/bin/sh
set -eu

# Sincroniza la contraseña de cruda_agente desde POSTGRES_AGENT_PASSWORD al inicializar PostgreSQL.
if [ -n "${POSTGRES_AGENT_PASSWORD:-}" ]; then
  ESCAPED_PASS=$(printf '%s' "${POSTGRES_AGENT_PASSWORD}" | sed "s/'/''/g")
  psql -v ON_ERROR_STOP=1 --username "${POSTGRES_USER}" --dbname "cruda" <<-EOSQL
    ALTER ROLE cruda_agente WITH PASSWORD '${ESCAPED_PASS}';
EOSQL
fi

#!/usr/bin/env bash
# =====================================================================
# GRUPO 5 - FIREBIRD 5.0 | Executa TODAS as demonstrações e salva as saídas
# Pré-requisito:  cd ambiente && docker compose up -d && docker compose build cliente
# Uso:            ./scripts/run_all.sh            (a partir da raiz do trabalho)
# Saídas:         evidencias/saidas/*.txt
# =====================================================================
set -u
cd "$(dirname "$0")/.."
OUT=evidencias/saidas
mkdir -p "$OUT"
C=fb5-sec
DB=localhost:/var/lib/firebird/data/portal_b2b.fdb

isql_as() {  # isql_as USER SENHA SCRIPT SAIDA [extra args]
  local u=$1 p=$2 s=$3 o=$4; shift 4
  echo ">>> $o  (usuário: $u)"
  {
    echo "-- ===================================================================="
    echo "-- Saída real: isql -user $u $* $DB -i /scripts/$s"
    echo "-- Firebird $(docker exec $C /opt/firebird/bin/isql -z </dev/null 2>/dev/null | head -1 | awk '{print $3}') | executado em $(date '+%d/%m/%Y %H:%M:%S')"
    echo "-- ===================================================================="
    docker exec $C /opt/firebird/bin/isql -q -m -user "$u" -password "$p" "$@" $DB -i "/scripts/$s" 2>&1
  } > "$OUT/$o.txt"
}
py() {  # py SCRIPT SAIDA
  echo ">>> $2  (cliente Python)"
  (cd ambiente && docker compose run --rm -T cliente "/scripts/python/$1" 2>&1) | grep -v '^ Container' > "$OUT/$2.txt"
}

# 0) Banco limpo
docker exec $C bash -c 'rm -f /var/lib/firebird/data/portal_b2b.fdb /backup/*'
docker exec $C bash -c ': > /var/log/fbaudit/audit_portal_b2b.log; : > /var/log/fbaudit/audit_services.log' 2>/dev/null
echo ">>> 01_schema"
docker exec $C /opt/firebird/bin/isql -q -user SYSDBA -password masterkey -i /scripts/01_schema_portal_b2b.sql > "$OUT/01_schema.txt" 2>&1
# remove usuários de execuções anteriores (ficam no security5.fdb, não no banco)
docker exec $C bash -c 'for u in ANA_GERENTE BRUNO_VENDAS CARLOS_ANALISTA DIANA_AUDITORA CLI_ALFA CLI_BETA INTRUSO TEMP_ESTAGIARIO; do echo "DROP USER $u; COMMIT;"; done | /opt/firebird/bin/isql -q -user SYSDBA -password masterkey localhost:/var/lib/firebird/data/portal_b2b.fdb' >/dev/null 2>&1

# DEMO 1 - usuários e privilégios
isql_as SYSDBA masterkey          02_demo1_usuarios_privilegios.sql 02_demo1_usuarios_privilegios
isql_as BRUNO_VENDAS 'Bruno#Vendas2026' 02b_demo1_teste_bruno.sql  02b_demo1_teste_bruno
# login de conta inativa / senha errada
{
  echo "-- Tentativa 1: senha ERRADA para BRUNO_VENDAS"
  echo "SELECT 1 FROM RDB\$DATABASE;" | docker exec -i $C /opt/firebird/bin/isql -q -m -user BRUNO_VENDAS -password 'chute123' $DB 2>&1
  echo "-- Tentativa 2: usuário que NÃO existe"
  echo "SELECT 1 FROM RDB\$DATABASE;" | docker exec -i $C /opt/firebird/bin/isql -q -m -user FANTASMA -password 'x' $DB 2>&1
  echo "(observe: a mensagem é idêntica - o Firebird não revela se o usuário existe)"
} > "$OUT/02c_demo1_falhas_login.txt"

# usuário SEM nenhum GRANT ainda consegue CONECTAR (não existe privilégio CONNECT no Firebird)
{
  echo "-- INTRUSO (nenhum GRANT neste banco) tenta conectar e ler dados"
  printf "SELECT CURRENT_USER AS CONECTADO_COMO, RDB\$GET_CONTEXT('SYSTEM','DB_NAME') AS BANCO FROM RDB\$DATABASE;\nSELECT COUNT(*) FROM EMPRESAS;\nSELECT COUNT(*) AS TABELAS_DE_SISTEMA_VISIVEIS FROM RDB\$RELATIONS;\n" \
    | docker exec -i $C /opt/firebird/bin/isql -q -m -user INTRUSO -password 'Intruso#2026' $DB 2>&1
} > "$OUT/02d_demo1_intruso_sem_grant.txt"

# DEMO 2 - controle de acesso
isql_as BRUNO_VENDAS 'Bruno#Vendas2026' 03_demo2_controle_acesso.sql 03_demo2_controle_acesso

# DEMO 3 - segurança em nível de linha / coluna (RLS por views)
isql_as SYSDBA masterkey                 04_demo3_rls_setup.sql      04_demo3_rls_setup
isql_as CLI_ALFA 'Alfa#Portal2026'       04b_demo3_rls_cliente.sql   04b_demo3_rls_cli_alfa
isql_as CLI_BETA 'Beta#Portal2026'       04b_demo3_rls_cliente.sql   04c_demo3_rls_cli_beta
isql_as CARLOS_ANALISTA 'Carlos#Bi2026'  04d_demo3_mascaramento.sql  04d_demo3_mascaramento_carlos

# DEMO 4 - criptografia
isql_as SYSDBA masterkey                 05_demo4_criptografia.sql   05_demo4_criptografia
isql_as ANA_GERENTE 'Ana#Gerente2026'    05b_demo4_cripto_teste.sql  05b_demo4_cripto_ana
isql_as BRUNO_VENDAS 'Bruno#Vendas2026'  05b_demo4_cripto_teste.sql  05c_demo4_cripto_bruno
bash scripts/05d_demo4_captura_rede.sh > "$OUT/05d_demo4_captura_rede.txt" 2>&1

# DEMO 5 - auditoria
isql_as SYSDBA masterkey                 06_demo5_auditoria_setup.sql 06_demo5_auditoria_setup
isql_as ANA_GERENTE 'Ana#Gerente2026'    06b_demo5_acoes_ana.sql      06b_demo5_acoes_ana
echo "SELECT 1 FROM RDB\$DATABASE;" | docker exec -i $C /opt/firebird/bin/isql -q -m -user INTRUSO -password 'Intruso#2026' $DB > "$OUT/06c_demo5_intruso_bloqueado.txt" 2>&1
# sessão do Bruno aberta em paralelo, para a auditora enxergá-la no MON$ATTACHMENTS
docker exec -d $C bash -c "(echo 'SELECT 1 FROM RDB\$DATABASE;'; sleep 20) | /opt/firebird/bin/isql -q -user BRUNO_VENDAS -password 'Bruno#Vendas2026' $DB"
sleep 2
isql_as DIANA_AUDITORA 'Diana#Audit2026' 06d_demo5_consulta_auditoria.sql 06d_demo5_consulta_auditoria -role R_AUDITOR
sleep 2
docker exec $C cat /var/log/fbaudit/audit_portal_b2b.log > "$OUT/06e_demo5_trace_audit_log.txt" 2>&1

# DEMO 6 - procedures, SQL SECURITY e SQL Injection
isql_as SYSDBA masterkey                 07_demo6_procedures_setup.sql 07_demo6_procedures_setup
isql_as BRUNO_VENDAS 'Bruno#Vendas2026'  07b_demo6_procedures_teste.sql 07b_demo6_procedures_bruno
py sql_injection_demo.py                 07c_demo6_sql_injection_python

# DEMO 7 - revogação
isql_as SYSDBA masterkey                 08_demo7_revogacao.sql       08_demo7_revogacao
isql_as BRUNO_VENDAS 'Bruno#Vendas2026'  08b_demo7_pos_revogacao.sql  08b_demo7_pos_revogacao_bruno
py revogacao_sessao_ativa.py             08c_demo7_revogacao_sessao_ativa
py forca_bruta.py                        08d_forca_bruta_atraso

# DEMO 8 - transações, concorrência, backup
isql_as SYSDBA masterkey                 09_demo8_transacoes.sql      09_demo8_transacoes
py concorrencia_isolamento.py            09b_demo8_concorrencia
bash scripts/09c_demo8_queda_servidor.sh > "$OUT/09c_demo8_queda_servidor.txt" 2>&1
bash scripts/10_backup_seguro.sh > "$OUT/10_backup_seguro.txt" 2>&1

echo "Concluído. Saídas em $OUT/"

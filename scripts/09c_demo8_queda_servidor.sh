#!/usr/bin/env bash
# =====================================================================
# GRUPO 5 - FIREBIRD 5.0 | DEMO 8 (falha) - Queda abrupta do servidor no meio
# de uma transação. Prova de atomicidade/durabilidade após "crash".
# =====================================================================
C=fb5-sec; DB=localhost:/var/lib/firebird/data/portal_b2b.fdb
ISQL="/opt/firebird/bin/isql -q -user SYSDBA -password masterkey $DB"
q() { echo "$1" | docker exec -i $C $ISQL 2>&1; }

echo "1) Estado inicial"
q "SELECT (SELECT COUNT(*) FROM PEDIDOS) AS PEDIDOS, (SELECT ESTOQUE FROM PRODUTOS WHERE SKU='ACM-001') AS ESTOQUE_ACM001 FROM RDB\$DATABASE;"

echo "2) Sessão em segundo plano: INSERT de 1000 pedidos + baixa de estoque, SEM COMMIT"
docker exec -d $C bash -c "(echo \"SET TERM ^; EXECUTE BLOCK AS DECLARE I INT = 0; BEGIN WHILE (I < 1000) DO BEGIN INSERT INTO PEDIDOS (CLIENTE_ID, FORNECEDOR_ID, VALOR_TOTAL) VALUES (1,3,1); I = I + 1; END UPDATE PRODUTOS SET ESTOQUE = 0 WHERE SKU='ACM-001'; END^ SET TERM ;^\"; sleep 60) | $ISQL"
sleep 3
q "SELECT COUNT(*) AS TRANSACOES_ATIVAS FROM MON\$TRANSACTIONS WHERE MON\$STATE = 1;"

echo "3) SIMULANDO QUEDA DE ENERGIA: kill -9 no servidor (docker kill)"
docker kill -s KILL $C >/dev/null && echo "   servidor morto em $(date +%T)"
sleep 2
docker start $C >/dev/null && echo "   servidor reiniciado em $(date +%T)"
sleep 6

echo "4) Estado após o reinício - a transação não confirmada desapareceu"
q "SELECT (SELECT COUNT(*) FROM PEDIDOS) AS PEDIDOS, (SELECT ESTOQUE FROM PRODUTOS WHERE SKU='ACM-001') AS ESTOQUE_ACM001 FROM RDB\$DATABASE;"

echo "5) Verificação de integridade física do banco (gfix -validate -full)"
docker exec $C /opt/firebird/bin/gfix -v -full -user SYSDBA -password masterkey $DB 2>&1 && echo "   validação concluída sem erros"
docker exec $C tail -n 12 /opt/firebird/firebird.log | grep -iE "validation|error|warning|Database:" | tail -5

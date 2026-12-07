/* =====================================================================
   DEMO 4 (teste) - Executar como ANA_GERENTE (tem R_FINANCEIRO) e
   como BRUNO_VENDAS (não tem). Mesmo script, resultados diferentes.
   ===================================================================== */
SET ECHO ON;
SELECT CURRENT_USER AS USUARIO, RDB$ROLE_IN_USE('R_FINANCEIRO') AS TEM_FINANCEIRO,
       RDB$GET_CONTEXT('SYSTEM','WIRE_CRYPT_PLUGIN') AS CRIPTO_CANAL FROM RDB$DATABASE;

-- A aplicação informa a chave para a sessão
SELECT RDB$SET_CONTEXT('USER_SESSION','CHAVE_AES','K9#vT2!qLm8@Zr4$Wx7^Pb1&Hc6*Nd3?') AS OK FROM RDB$DATABASE;

-- Leitura direta da tabela (ninguém além do dono tem SELECT)
SELECT EMPRESA_ID, CONTA_CIFRADA FROM DADOS_BANCARIOS;

-- Leitura pela função controlada (somente R_FINANCEIRO)
SELECT FN_LER_CONTA(3) AS CONTA_ACME, FN_LER_CONTA(4) AS CONTA_DELTA FROM RDB$DATABASE;

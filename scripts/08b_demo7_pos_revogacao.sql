/* =====================================================================
   DEMO 7 (teste) - BRUNO_VENDAS em uma NOVA conexão, após o REVOKE
   ===================================================================== */
SET ECHO ON;
-- [AINDA PERMITIDO] SELECT não foi revogado
SELECT COUNT(*) AS PEDIDOS_VISIVEIS FROM PEDIDOS;

-- [AGORA NEGADO] INSERT foi revogado
INSERT INTO PEDIDOS (CLIENTE_ID, FORNECEDOR_ID, VALOR_TOTAL) VALUES (1, 3, 50.00);

-- [AGORA NEGADO] UPDATE (STATUS) foi revogado
UPDATE PEDIDOS SET STATUS = 'FATURADO' WHERE ID = 3;

-- [AGORA NEGADO] a procedure vulnerável não pode mais ser executada
SELECT * FROM SP_BUSCA_VULNERAVEL('x'' OR ''1''=''1');

-- [AINDA PERMITIDO] a versão segura continua disponível
SELECT * FROM SP_BUSCA_SEGURA('DLT-002');

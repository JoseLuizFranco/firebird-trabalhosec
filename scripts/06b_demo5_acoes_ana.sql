/* =====================================================================
   DEMO 5 (ações) - ANA_GERENTE executa operações que serão auditadas
   ===================================================================== */
SET ECHO ON;
-- Reajuste de preço e de custo de um produto
UPDATE PRODUTOS SET PRECO_VENDA = 165.00, CUSTO = 101.00 WHERE SKU = 'ACM-001';
-- Desconto "suspeito" em um pedido já aprovado
UPDATE PEDIDOS SET VALOR_TOTAL = 900.00 WHERE ID = 1;
-- Cancelamento e exclusão de pedido
UPDATE PEDIDOS SET STATUS = 'CANCELADO' WHERE ID = 2;
DELETE FROM PEDIDOS WHERE ID = 2;
COMMIT;

-- [NEGADO] tentar apagar os rastros: sem privilégio na tabela de auditoria
DELETE FROM AUDITORIA_LOG;
-- [NEGADO] tentar forjar um registro de auditoria
INSERT INTO AUDITORIA_LOG (OBJETO, OPERACAO, DETALHE) VALUES ('PEDIDOS','UPDATE','nada aconteceu');
-- [NEGADO] tentar acessar dados bancários (será registrado como ERRO no trace)
SELECT * FROM DADOS_BANCARIOS;

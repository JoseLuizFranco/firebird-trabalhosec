/* =====================================================================
   DEMO 1 (teste) - Conectado como BRUNO_VENDAS (role R_VENDEDOR)
     isql -q -m -user BRUNO_VENDAS -password 'Bruno#Vendas2026' localhost:/var/lib/firebird/data/portal_b2b.fdb \
          -i /scripts/02b_demo1_teste_bruno.sql
   ===================================================================== */
SET ECHO ON;

-- Quem sou eu? Qual role está ativa? O canal está criptografado?
SELECT CURRENT_USER AS USUARIO, CURRENT_ROLE AS ROLE_ATIVA,
       RDB$ROLE_IN_USE('R_VENDEDOR') AS TEM_R_VENDEDOR,
       RDB$GET_CONTEXT('SYSTEM','WIRE_ENCRYPTED') AS CANAL_CRIPTO
FROM RDB$DATABASE;

-- [PERMITIDO] Ler o catálogo (view sem a coluna CUSTO)
SELECT SKU, DESCRICAO, PRECO_VENDA, ESTOQUE FROM V_CATALOGO;

-- [PERMITIDO] Criar um pedido
INSERT INTO PEDIDOS (CLIENTE_ID, FORNECEDOR_ID, VALOR_TOTAL) VALUES (1, 3, 300.00);

-- [PERMITIDO] Alterar a coluna STATUS (privilégio de coluna)
UPDATE PEDIDOS SET STATUS = 'APROVADO' WHERE ID = 2;

SELECT ID, CLIENTE_ID, STATUS, VALOR_TOTAL, CRIADO_POR FROM PEDIDOS ORDER BY ID;
COMMIT;

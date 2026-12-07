/* =====================================================================
   DEMO 3 (teste) - Executar como CLI_ALFA e depois como CLI_BETA.
   O MESMO script produz resultados DIFERENTES conforme o usuário.
   ===================================================================== */
SET ECHO ON;

SELECT CURRENT_USER AS USUARIO, FN_MINHA_EMPRESA() AS MINHA_EMPRESA_ID FROM RDB$DATABASE;

-- Somente os pedidos da própria empresa aparecem
SELECT ID, CLIENTE_ID, FORNECEDOR_ID, STATUS, VALOR_TOTAL FROM V_MEUS_PEDIDOS ORDER BY ID;

-- [NEGADO] acesso direto à tabela base
SELECT COUNT(*) FROM PEDIDOS;

-- [NEGADO pelo WITH CHECK OPTION] tentar criar pedido em nome de OUTRA empresa
-- (empresa 1 = Alfa, 2 = Beta: o comando usa a empresa "do outro")
INSERT INTO V_MEUS_PEDIDOS (CLIENTE_ID, FORNECEDOR_ID, VALOR_TOTAL)
  VALUES (CASE WHEN FN_MINHA_EMPRESA() = 1 THEN 2 ELSE 1 END, 3, 999.00);

-- [PERMITIDO] criar pedido para a própria empresa
INSERT INTO V_MEUS_PEDIDOS (CLIENTE_ID, FORNECEDOR_ID, VALOR_TOTAL)
  VALUES (FN_MINHA_EMPRESA(), 4, 120.00);

SELECT ID, CLIENTE_ID, STATUS, VALOR_TOTAL FROM V_MEUS_PEDIDOS ORDER BY ID;
COMMIT;

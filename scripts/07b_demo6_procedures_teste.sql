/* =====================================================================
   DEMO 6 (teste) - BRUNO_VENDAS (sem UPDATE em PRODUTOS, sem SELECT em PRODUTOS/CONTATOS)
   ===================================================================== */
SET ECHO ON;

-- [NEGADO] Atualização direta da tabela (o Firebird checa primeiro o SELECT exigido pelo WHERE/expressão)
UPDATE PRODUTOS SET PRECO_VENDA = 999 WHERE SKU = 'DLT-001';

-- [PERMITIDO] via procedure DEFINER, dentro da regra (5%)
EXECUTE PROCEDURE SP_REAJUSTE_DEFINER ('DLT-001', 5);
SELECT SKU, PRECO_VENDA FROM V_CATALOGO WHERE SKU = 'DLT-001';

-- [NEGADO pela REGRA] mesmo via DEFINER, a regra de negócio limita o abuso (50%)
EXECUTE PROCEDURE SP_REAJUSTE_DEFINER ('DLT-001', 50);

-- [NEGADO] via procedure INVOKER: roda com os privilégios do Bruno, que não tem UPDATE
EXECUTE PROCEDURE SP_REAJUSTE_INVOKER ('DLT-001', 5);
COMMIT;

-- ===================== SQL INJECTION =====================
-- Uso normal da busca
SELECT * FROM SP_BUSCA_VULNERAVEL('ACM-001');

-- ATAQUE 1: tautologia - lista TODO o catálogo
SELECT * FROM SP_BUSCA_VULNERAVEL('x'' OR ''1''=''1');

-- ATAQUE 2: UNION - extrai a coluna CONFIDENCIAL CUSTO (Bruno não tem acesso a ela!)
SELECT * FROM SP_BUSCA_VULNERAVEL('x'' UNION SELECT SKU, ''CUSTO SIGILOSO: '' || CUSTO, CUSTO FROM PRODUTOS --');

-- ATAQUE 3: UNION - extrai CPF e e-mail de CONTATOS (dados pessoais - LGPD!)
SELECT * FROM SP_BUSCA_VULNERAVEL('x'' UNION SELECT CPF, NOME || '' <'' || EMAIL || ''>'', 0 FROM CONTATOS --');

-- Mesmos ataques contra a versão PARAMETRIZADA: nenhuma linha retorna
-- (ou erro de TIPO/TAMANHO: a entrada é tratada como DADO, nunca como SQL)
SELECT * FROM SP_BUSCA_SEGURA('ACM-001');
SELECT * FROM SP_BUSCA_SEGURA('x'' OR ''1''=''1');
SELECT * FROM SP_BUSCA_SEGURA('x'' UNION SELECT CPF, NOME || '' <'' || EMAIL || ''>'', 0 FROM CONTATOS --');
SELECT 'fim - a versao parametrizada tratou a entrada apenas como DADO' AS RESULTADO FROM RDB$DATABASE;

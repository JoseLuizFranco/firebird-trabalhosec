/* =====================================================================
   DEMO 3 (teste) - Executar como CARLOS_ANALISTA (role R_ANALISTA)
   Mostra proteção de dados confidenciais por coluna e mascaramento.
   ===================================================================== */
SET ECHO ON;

-- [PERMITIDO] dados pessoais MASCARADOS
SELECT * FROM V_CONTATOS_MASCARADOS;

-- [PERMITIDO] dados agregados
SELECT * FROM V_VENDAS_POR_FORNECEDOR;

-- [NEGADO] dados pessoais em claro
SELECT NOME, CPF, EMAIL FROM CONTATOS;

-- [NEGADO] coluna CUSTO (só existe na tabela base PRODUTOS)
SELECT SKU, CUSTO FROM PRODUTOS;

-- [ERRO] a view do catálogo simplesmente não possui a coluna CUSTO
SELECT SKU, CUSTO FROM V_CATALOGO;

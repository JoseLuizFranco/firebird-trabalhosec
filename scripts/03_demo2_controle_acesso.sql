/* =====================================================================
   GRUPO 5 - FIREBIRD 5.0 | DEMO 2 - Controle de acesso (operações NEGADAS)
   Conectado como BRUNO_VENDAS (role R_VENDEDOR):
     isql -q -m -user BRUNO_VENDAS -password 'Bruno#Vendas2026' localhost:/var/lib/firebird/data/portal_b2b.fdb \
          -i /scripts/03_demo2_controle_acesso.sql
   Cada comando abaixo DEVE falhar com SQLSTATE 28000 (no permission).
   ===================================================================== */
SET ECHO ON;

-- [NEGADO] Excluir pedidos: R_VENDEDOR não possui DELETE em PEDIDOS
DELETE FROM PEDIDOS WHERE ID = 1;

-- [NEGADO] Alterar o VALOR do pedido: só há UPDATE na coluna STATUS
UPDATE PEDIDOS SET VALOR_TOTAL = 1.00 WHERE ID = 1;

-- [NEGADO] Ler a tabela base PRODUTOS (que contém o CUSTO confidencial)
SELECT SKU, CUSTO FROM PRODUTOS;

-- [NEGADO] Ler dados bancários e dados pessoais (CPF)
SELECT * FROM DADOS_BANCARIOS;
SELECT NOME, CPF FROM CONTATOS;

-- [NEGADO] DDL: criar ou apagar objetos (sem privilégio de metadados)
CREATE TABLE HACK (X INTEGER);
DROP TABLE PEDIDOS;

-- [NEGADO] Escalada de privilégio: conceder a si mesmo (sem WITH GRANT OPTION)
GRANT DELETE ON PEDIDOS TO USER BRUNO_VENDAS;

-- [NEGADO] Ativar uma role que não lhe foi concedida
SET ROLE R_GERENTE;

-- [NEGADO] Gerenciar usuários (não é administrador)
CREATE USER HACKER PASSWORD 'x';

ROLLBACK;
SELECT 'fim da demo 2 - todos os acessos indevidos foram bloqueados' AS RESULTADO FROM RDB$DATABASE;

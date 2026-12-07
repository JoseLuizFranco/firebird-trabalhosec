/* =====================================================================
   GRUPO 5 - FIREBIRD 5.0 | DEMO 3 - Segurança em nível de LINHA e COLUNA
   Executar como SYSDBA.

   LIMITAÇÃO: o Firebird 5 NÃO possui Row-Level Security nativo
   (não há CREATE POLICY como no PostgreSQL nem VPD como no Oracle).
   ALTERNATIVA TÉCNICA aplicada:
     (a) função SQL SECURITY DEFINER que descobre a empresa do usuário logado
     (b) VIEW filtrada por essa função + WITH CHECK OPTION (bloqueia gravação fora do escopo)
     (c) usuário recebe privilégio SOMENTE na view, nunca na tabela base
     (d) VIEW de mascaramento para dados pessoais (LGPD)
   ===================================================================== */
SET ECHO ON;
SET TERM ^ ;

/* (a) Descobre a empresa do usuário conectado.
       SQL SECURITY DEFINER: roda com os privilégios do DONO da função,
       então o cliente não precisa (e não deve) ter SELECT em EMPRESAS. */
CREATE OR ALTER FUNCTION FN_MINHA_EMPRESA RETURNS INTEGER
SQL SECURITY DEFINER
AS
BEGIN
  RETURN (SELECT ID FROM EMPRESAS WHERE LOGIN_PORTAL = CURRENT_USER);
END^
SET TERM ; ^

/* (b) Views "RLS": cada cliente enxerga apenas os SEUS pedidos.
   Obs.: o Firebird proíbe subconsultas em views WITH CHECK OPTION,
   por isso o filtro foi encapsulado na função FN_MINHA_EMPRESA. */
CREATE VIEW V_MEUS_PEDIDOS (ID, CLIENTE_ID, FORNECEDOR_ID, DATA_PEDIDO, STATUS, VALOR_TOTAL) AS
  SELECT ID, CLIENTE_ID, FORNECEDOR_ID, DATA_PEDIDO, STATUS, VALOR_TOTAL
  FROM PEDIDOS
  WHERE CLIENTE_ID = FN_MINHA_EMPRESA()
WITH CHECK OPTION;

/* Catálogo para o portal (sem custo) */
GRANT SELECT ON V_CATALOGO TO ROLE R_PORTAL_CLIENTE;
/* (c) Privilégios SOMENTE na view */
GRANT SELECT, INSERT ON V_MEUS_PEDIDOS TO ROLE R_PORTAL_CLIENTE;
GRANT EXECUTE ON FUNCTION FN_MINHA_EMPRESA TO ROLE R_PORTAL_CLIENTE;

/* (d) Mascaramento de dados pessoais para o analista de BI */
CREATE VIEW V_CONTATOS_MASCARADOS (EMPRESA, NOME, EMAIL, CPF) AS
  SELECT E.RAZAO_SOCIAL,
         C.NOME,
         LEFT(C.EMAIL, 2) || '*****' || SUBSTRING(C.EMAIL FROM POSITION('@' IN C.EMAIL)),
         '***.' || SUBSTRING(C.CPF FROM 4 FOR 3) || '.***-**'
  FROM CONTATOS C JOIN EMPRESAS E ON E.ID = C.EMPRESA_ID;

/* Visão agregada para BI: totais sem expor pedidos individuais */
CREATE VIEW V_VENDAS_POR_FORNECEDOR (FORNECEDOR, QTD_PEDIDOS, TOTAL) AS
  SELECT E.RAZAO_SOCIAL, COUNT(*), SUM(P.VALOR_TOTAL)
  FROM PEDIDOS P JOIN EMPRESAS E ON E.ID = P.FORNECEDOR_ID
  GROUP BY E.RAZAO_SOCIAL;

GRANT SELECT ON V_CONTATOS_MASCARADOS   TO ROLE R_ANALISTA;
GRANT SELECT ON V_VENDAS_POR_FORNECEDOR TO ROLE R_ANALISTA;
COMMIT;

/* SYSDBA enxerga tudo (comparação) */
SELECT ID, CLIENTE_ID, STATUS, VALOR_TOTAL FROM PEDIDOS ORDER BY ID;

/* =====================================================================
   GRUPO 5 - FIREBIRD 5.0 | DEMO 1 - Usuários, papéis (roles) e privilégios
   Executar como SYSDBA (administrador do servidor):
     isql -q -m -user SYSDBA -password masterkey localhost:/var/lib/firebird/data/portal_b2b.fdb \
          -i /scripts/02_demo1_usuarios_privilegios.sql
   ===================================================================== */
SET ECHO ON;
SET LIST OFF;

/* ---------------------------------------------------------------------
   1) AUTENTICAÇÃO / GERENCIAMENTO DE USUÁRIOS
   No Firebird 3+ os usuários ficam no banco de segurança (security5.fdb),
   gerenciado pelo plugin "Srp" (Secure Remote Password). A senha NÃO é
   armazenada: guarda-se apenas o "verifier" SRP + salt.
   --------------------------------------------------------------------- */
CREATE USER ANA_GERENTE     PASSWORD 'Ana#Gerente2026'  FIRSTNAME 'Ana'    LASTNAME 'Gerente'   USING PLUGIN Srp;
CREATE USER BRUNO_VENDAS    PASSWORD 'Bruno#Vendas2026' FIRSTNAME 'Bruno'  LASTNAME 'Vendas'    USING PLUGIN Srp;
CREATE USER CARLOS_ANALISTA PASSWORD 'Carlos#Bi2026'    FIRSTNAME 'Carlos' LASTNAME 'Analista'  USING PLUGIN Srp;
CREATE USER DIANA_AUDITORA  PASSWORD 'Diana#Audit2026'  FIRSTNAME 'Diana'  LASTNAME 'Auditora'  USING PLUGIN Srp;
CREATE USER CLI_ALFA        PASSWORD 'Alfa#Portal2026'  FIRSTNAME 'Alfa'   LASTNAME 'Supermercados';
CREATE USER CLI_BETA        PASSWORD 'Beta#Portal2026'  FIRSTNAME 'Beta'   LASTNAME 'Atacadista';
CREATE USER INTRUSO         PASSWORD 'Intruso#2026'     FIRSTNAME 'Usuario' LASTNAME 'Sem privilegios';

/* Alteração de usuário: troca de senha, atributos (TAGS) e desativação */
ALTER USER BRUNO_VENDAS SET TAGS (DEPARTAMENTO = 'COMERCIAL', MATRICULA = '1042');
CREATE USER TEMP_ESTAGIARIO PASSWORD 'Temp#2026';
ALTER USER TEMP_ESTAGIARIO INACTIVE;          -- conta bloqueada (não consegue logar)
COMMIT;

/* Consulta à tabela virtual de usuários (só SYSDBA/RDB$ADMIN vê todos) */
SELECT CAST(SEC$USER_NAME AS VARCHAR(20)) AS USUARIO,
       CAST(SEC$FIRST_NAME AS VARCHAR(10)) AS NOME,
       SEC$ACTIVE AS ATIVO, SEC$ADMIN AS EH_ADMIN,
       CAST(SEC$PLUGIN AS VARCHAR(8)) AS PLUGIN
FROM SEC$USERS ORDER BY 1;

SELECT CAST(SEC$USER_NAME AS VARCHAR(15)) AS USUARIO,
       CAST(SEC$KEY AS VARCHAR(15)) AS ATRIBUTO,
       CAST(SEC$VALUE AS VARCHAR(15)) AS VALOR
FROM SEC$USER_ATTRIBUTES;

/* Remoção de usuário */
DROP USER TEMP_ESTAGIARIO;
COMMIT;

/* ---------------------------------------------------------------------
   2) ROLES (papéis) - agrupam privilégios por função de negócio
   --------------------------------------------------------------------- */
CREATE ROLE R_GERENTE;
CREATE ROLE R_VENDEDOR;
CREATE ROLE R_ANALISTA;
CREATE ROLE R_PORTAL_CLIENTE;
/* Firebird 4+: role com PRIVILÉGIOS DE SISTEMA (sem ser SYSDBA) */
CREATE ROLE R_AUDITOR SET SYSTEM PRIVILEGES TO MONITOR_ANY_ATTACHMENT, TRACE_ANY_ATTACHMENT;
COMMIT;

/* ---------------------------------------------------------------------
   3) GRANT - princípio do menor privilégio
   --------------------------------------------------------------------- */
-- Gerente: manutenção completa dos dados de negócio
GRANT SELECT, INSERT, UPDATE, DELETE ON EMPRESAS     TO ROLE R_GERENTE;
GRANT SELECT, INSERT, UPDATE, DELETE ON PRODUTOS     TO ROLE R_GERENTE;
GRANT SELECT, INSERT, UPDATE, DELETE ON PEDIDOS      TO ROLE R_GERENTE;
GRANT SELECT, INSERT, UPDATE, DELETE ON ITENS_PEDIDO TO ROLE R_GERENTE;
GRANT SELECT ON CONTATOS TO ROLE R_GERENTE;

-- Vendedor: lê catálogo e pedidos, cria pedidos, altera SOMENTE a coluna STATUS
GRANT SELECT ON EMPRESAS TO ROLE R_VENDEDOR;
GRANT SELECT, INSERT ON PEDIDOS TO ROLE R_VENDEDOR;
GRANT UPDATE (STATUS) ON PEDIDOS TO ROLE R_VENDEDOR;          -- privilégio por COLUNA
GRANT SELECT, INSERT ON ITENS_PEDIDO TO ROLE R_VENDEDOR;

/* Segurança por coluna em LEITURA: Firebird não tem GRANT SELECT(coluna).
   Alternativa: VIEW que expõe apenas colunas permitidas (sem CUSTO). */
CREATE VIEW V_CATALOGO (ID, SKU, DESCRICAO, PRECO_VENDA, ESTOQUE, FORNECEDOR) AS
  SELECT P.ID, P.SKU, P.DESCRICAO, P.PRECO_VENDA, P.ESTOQUE, E.RAZAO_SOCIAL
  FROM PRODUTOS P JOIN EMPRESAS E ON E.ID = P.FORNECEDOR_ID;
GRANT SELECT ON V_CATALOGO TO ROLE R_VENDEDOR;
GRANT SELECT ON V_CATALOGO TO ROLE R_ANALISTA;

-- Analista (BI): somente leitura de dados agregados/mascarados (views criadas na DEMO 3)

-- Atribuição de roles. "DEFAULT" (FB4+) ativa a role automaticamente no login.
GRANT DEFAULT R_GERENTE  TO USER ANA_GERENTE;
GRANT DEFAULT R_VENDEDOR TO USER BRUNO_VENDAS;
GRANT DEFAULT R_ANALISTA TO USER CARLOS_ANALISTA;
GRANT R_AUDITOR          TO USER DIANA_AUDITORA;   -- sem DEFAULT: precisa conectar com -role R_AUDITOR
GRANT DEFAULT R_PORTAL_CLIENTE TO USER CLI_ALFA;
GRANT DEFAULT R_PORTAL_CLIENTE TO USER CLI_BETA;
COMMIT;

/* ---------------------------------------------------------------------
   4) Conferência dos privilégios no dicionário de dados (RDB$USER_PRIVILEGES)
      Privilégio: S=SELECT I=INSERT U=UPDATE D=DELETE R=REFERENCES X=EXECUTE
                  G=USAGE M=membro de role
   --------------------------------------------------------------------- */
SELECT CAST(TRIM(RDB$USER) AS VARCHAR(18))          AS QUEM,
       CAST(TRIM(RDB$RELATION_NAME) AS VARCHAR(16)) AS OBJETO,
       CAST(CASE WHEN RDB$PRIVILEGE = 'M' AND RDB$FIELD_NAME = 'D' THEN '(DEFAULT)'
                 ELSE COALESCE(TRIM(RDB$FIELD_NAME),'(todas)') END AS VARCHAR(10)) AS COLUNA,
       CAST(LIST(TRIM(RDB$PRIVILEGE), '') AS VARCHAR(10)) AS PRIVS
FROM RDB$USER_PRIVILEGES
WHERE RDB$USER IN ('R_GERENTE','R_VENDEDOR','R_ANALISTA','ANA_GERENTE','BRUNO_VENDAS',
                   'CARLOS_ANALISTA','DIANA_AUDITORA')
GROUP BY 1,2,3 ORDER BY 1,2,3;

/* =====================================================================
   GRUPO 5 - FIREBIRD 5.0 | DEMO 4 - Criptografia e proteção dos dados
   Executar como SYSDBA.

   Recursos nativos do Firebird 4/5 usados aqui:
     ENCRYPT/DECRYPT (AES, ChaCha20...), CRYPT_HASH (SHA-256/512),
     RSA_PRIVATE/RSA_PUBLIC/RSA_SIGN_HASH/RSA_VERIFY_HASH, GEN_UUID,
     WireCrypt (canal cliente-servidor com ChaCha64) e MON$ATTACHMENTS.
   ===================================================================== */
SET ECHO ON;
SET LIST ON;

/* ---------------------------------------------------------------------
   1) Criptografia do canal (wire encryption) - configurada no firebird.conf:
        WireCrypt = Required   |   WireCryptPlugin = ChaCha64, ChaCha, Arc4
      A sessão abaixo comprova o algoritmo negociado com o cliente.
   --------------------------------------------------------------------- */
SELECT MON$USER, MON$AUTH_METHOD, MON$WIRE_ENCRYPTED, MON$WIRE_CRYPT_PLUGIN,
       MON$REMOTE_PROTOCOL, MON$REMOTE_ADDRESS
FROM MON$ATTACHMENTS WHERE MON$ATTACHMENT_ID = CURRENT_CONNECTION;

/* ---------------------------------------------------------------------
   2) TDE (criptografia transparente do arquivo .fdb)
      O Firebird oferece a INFRAESTRUTURA (ALTER DATABASE ENCRYPT WITH <plugin>),
      mas NÃO distribui um plugin de produção. Sem plugin, o comando falha:
   --------------------------------------------------------------------- */
ALTER DATABASE ENCRYPT WITH "DbCrypt_example" KEY "chave_lab";
/* Alternativa: plugins de terceiros (ex.: IBSurgeon FBCrypt / Firebird Encryption
   plugin) ou criptografia do volume (LUKS/dm-crypt, BitLocker) + criptografia de colunas. */

SET LIST OFF;
/* ---------------------------------------------------------------------
   3) Criptografia de COLUNA (AES-256 em modo CTR) para dados bancários
      - A CHAVE não fica no banco: a aplicação a informa por sessão
        (variável de contexto USER_SESSION).
      - IV aleatório por registro (GEN_UUID = 16 bytes), gravado junto ao texto cifrado.
      - Hash SHA-256 para permitir busca/comparação sem decifrar.
   --------------------------------------------------------------------- */
CREATE ROLE R_FINANCEIRO;
CREATE EXCEPTION E_SEM_ACESSO_FINANCEIRO 'Acesso negado: requer a role R_FINANCEIRO';
CREATE EXCEPTION E_CHAVE_INVALIDA 'Chave AES-256 ausente ou invalida na sessao';
COMMIT;
SET TERM ^ ;
CREATE OR ALTER PROCEDURE SP_GRAVAR_CONTA (P_EMPRESA INTEGER, P_CONTA VARCHAR(20))
SQL SECURITY DEFINER
AS
  DECLARE CHAVE VARCHAR(32) CHARACTER SET OCTETS;
  DECLARE IV    VARCHAR(16) CHARACTER SET OCTETS;
BEGIN
  IF (NOT RDB$ROLE_IN_USE('R_FINANCEIRO') AND CURRENT_USER <> 'SYSDBA') THEN
    EXCEPTION E_SEM_ACESSO_FINANCEIRO;
  CHAVE = RDB$GET_CONTEXT('USER_SESSION', 'CHAVE_AES');
  IF (CHAVE IS NULL OR OCTET_LENGTH(CHAVE) <> 32) THEN
    EXCEPTION E_CHAVE_INVALIDA;
  IV = GEN_UUID();
  UPDATE DADOS_BANCARIOS
     SET CONTA_CIFRADA = :IV || ENCRYPT(:P_CONTA USING AES MODE CTR KEY :CHAVE IV :IV),
         CONTA_HASH    = LOWER(HEX_ENCODE(CRYPT_HASH(:P_CONTA USING SHA256)))
   WHERE EMPRESA_ID = :P_EMPRESA;
END^

CREATE OR ALTER FUNCTION FN_LER_CONTA (P_EMPRESA INTEGER) RETURNS VARCHAR(20)
SQL SECURITY DEFINER
AS
  DECLARE CHAVE VARCHAR(32) CHARACTER SET OCTETS;
  DECLARE DADO  VARBINARY(64);
BEGIN
  IF (NOT RDB$ROLE_IN_USE('R_FINANCEIRO') AND CURRENT_USER <> 'SYSDBA') THEN
    EXCEPTION E_SEM_ACESSO_FINANCEIRO;
  CHAVE = RDB$GET_CONTEXT('USER_SESSION', 'CHAVE_AES');
  SELECT CONTA_CIFRADA FROM DADOS_BANCARIOS WHERE EMPRESA_ID = :P_EMPRESA INTO :DADO;
  RETURN CAST(DECRYPT(SUBSTRING(DADO FROM 17) USING AES MODE CTR KEY :CHAVE
                      IV SUBSTRING(DADO FROM 1 FOR 16)) AS VARCHAR(20));
END^
SET TERM ; ^

/* Somente o financeiro pode executar as rotinas; NINGUÉM recebe SELECT direto na tabela */
GRANT EXECUTE ON PROCEDURE SP_GRAVAR_CONTA TO ROLE R_FINANCEIRO;
GRANT EXECUTE ON FUNCTION  FN_LER_CONTA    TO ROLE R_FINANCEIRO;
GRANT DEFAULT R_FINANCEIRO TO USER ANA_GERENTE;
COMMIT;

/* Cifrando as contas (a chave seria fornecida pela aplicação / cofre de segredos) */
SELECT RDB$SET_CONTEXT('USER_SESSION','CHAVE_AES','K9#vT2!qLm8@Zr4$Wx7^Pb1&Hc6*Nd3?') AS CHAVE_DEFINIDA FROM RDB$DATABASE;
EXECUTE PROCEDURE SP_GRAVAR_CONTA (3, '00012345-6');
EXECUTE PROCEDURE SP_GRAVAR_CONTA (4, '00098765-4');
COMMIT;

/* Como o dado fica ARMAZENADO (o que um invasor veria lendo a tabela ou o arquivo .fdb) */
SELECT EMPRESA_ID, BANCO, AGENCIA,
       CAST(HEX_ENCODE(CONTA_CIFRADA) AS VARCHAR(60)) AS CONTA_CIFRADA_HEX,
       SUBSTRING(CONTA_HASH FROM 1 FOR 16) || '...' AS HASH_SHA256_PREFIXO
FROM DADOS_BANCARIOS;

/* Decifrando com a chave correta */
SELECT EMPRESA_ID, FN_LER_CONTA(EMPRESA_ID) AS CONTA_DECIFRADA FROM DADOS_BANCARIOS;

/* Busca por igualdade usando o HASH (sem decifrar nada) */
SELECT EMPRESA_ID FROM DADOS_BANCARIOS
 WHERE CONTA_HASH = LOWER(HEX_ENCODE(CRYPT_HASH('00098765-4' USING SHA256)));

/* Com a chave ERRADA o resultado é lixo - não há como recuperar o dado */
SELECT EMPRESA_ID,
       HEX_ENCODE(DECRYPT(SUBSTRING(CONTA_CIFRADA FROM 17) USING AES MODE CTR
                  KEY 'chave-errada-chave-errada-123456' IV SUBSTRING(CONTA_CIFRADA FROM 1 FOR 16))) AS DECIFRADO_COM_CHAVE_ERRADA_HEX
FROM DADOS_BANCARIOS;

/* ---------------------------------------------------------------------
   4) Integridade com ASSINATURA DIGITAL RSA (FB4+): assina o pedido e
      detecta adulteração posterior do valor.
   --------------------------------------------------------------------- */
CREATE TABLE CHAVES_RSA (ID INTEGER PRIMARY KEY, PRIVADA VARBINARY(4096), PUBLICA VARBINARY(4096));
ALTER TABLE PEDIDOS ADD ASSINATURA VARBINARY(512);
COMMIT;
/* Par de chaves RSA-2048 (em produção a chave privada ficaria fora do banco / em HSM) */
SET TERM ^ ;
EXECUTE BLOCK AS
  DECLARE K VARBINARY(4096);
BEGIN
  K = RSA_PRIVATE(256);                       -- 256 bytes = 2048 bits
  INSERT INTO CHAVES_RSA VALUES (1, :K, RSA_PUBLIC(:K));
END^
SET TERM ; ^
UPDATE PEDIDOS P SET ASSINATURA = RSA_SIGN_HASH(
         CRYPT_HASH(P.ID || '|' || P.CLIENTE_ID || '|' || P.VALOR_TOTAL USING SHA256)
         KEY (SELECT PRIVADA FROM CHAVES_RSA WHERE ID = 1) HASH SHA256);
COMMIT;

SELECT P.ID, P.VALOR_TOTAL,
       RSA_VERIFY_HASH(CRYPT_HASH(P.ID || '|' || P.CLIENTE_ID || '|' || P.VALOR_TOTAL USING SHA256)
                       SIGNATURE P.ASSINATURA KEY (SELECT PUBLICA FROM CHAVES_RSA WHERE ID = 1) HASH SHA256) AS ASSINATURA_OK
FROM PEDIDOS P WHERE P.ID <= 4 ORDER BY P.ID;

/* Simula fraude: alguém altera o valor do pedido 1 direto na tabela */
UPDATE PEDIDOS SET VALOR_TOTAL = 15.00 WHERE ID = 1;

SELECT P.ID, P.VALOR_TOTAL,
       RSA_VERIFY_HASH(CRYPT_HASH(P.ID || '|' || P.CLIENTE_ID || '|' || P.VALOR_TOTAL USING SHA256)
                       SIGNATURE P.ASSINATURA KEY (SELECT PUBLICA FROM CHAVES_RSA WHERE ID = 1) HASH SHA256) AS ASSINATURA_OK
FROM PEDIDOS P WHERE P.ID <= 4 ORDER BY P.ID;
ROLLBACK;

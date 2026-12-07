# Referências: Grupo 5, Firebird

**Versão e edição pesquisadas:** Firebird 5.0.4.1812 (LI-V5.0.4.1812), edição única open source (IDPL/IPL), arquitetura SuperServer, Linux x86-64, imagem Docker oficial `firebirdsql/firebird:5`. Driver Python `firebird-driver`.


**Firebird (versão estudada: 5.0.4.1812, edição open source, SuperServer)**

1. FIREBIRD PROJECT. *Firebird 5.0 Language Reference*. Seções: Security (users, roles, privileges, SQL SECURITY, mappings), Built-in functions (ENCRYPT, DECRYPT, CRYPT_HASH, RSA_*), Context variables, Transaction control. Disponível em: https://firebirdsql.org/en/firebird-rdbms/ (seção Documentation).
2. FIREBIRD PROJECT. *Firebird 5.0 Release Notes*. https://firebirdsql.org/file/documentation/release_notes/html/en/5_0/rlsnotes50.html
3. FIREBIRD PROJECT. *Firebird 4.0 Release Notes*: System privileges, SQL SECURITY, ChaCha wire crypt, funções criptográficas, Built-in replication. https://firebirdsql.org/file/documentation/release_notes/html/en/4_0/rlsnotes40.html
4. FIREBIRD PROJECT. *Firebird 3.0 Release Notes*, capítulo "Security": SRP, plugins de autenticação, bancos de segurança, mappings, Wire Protocol Encryption, Database Encryption, Trace/Audit. https://firebirdsql.org/file/documentation/release_notes/html/en/3_0/rlsnotes30.html
5. FIREBIRD PROJECT. Arquivos `firebird.conf`, `databases.conf` e `fbtrace.conf` da distribuição 5.0.4 (comentários oficiais dos parâmetros `AuthServer`, `WireCrypt`, `AuditTraceConfigFile`, `UdfAccess`, `RemoteAccess` e dos eventos de trace).
6. FIREBIRD PROJECT. *Firebird Docker images*. https://github.com/FirebirdSQL/firebird-docker
7. FIREBIRDSQL. *firebird-driver: Python driver for Firebird*. https://firebird-driver.readthedocs.io
8. BORRIE, H.; FIREBIRD PROJECT. *gbak*, *nbackup* e *gfix* (Firebird Utilities Documentation). https://firebirdsql.org/en/reference-manuals/

**Demais SGBDs (comparativo)**

9. THE POSTGRESQL GLOBAL DEVELOPMENT GROUP. *PostgreSQL 17 Documentation*: Client Authentication, Database Roles, Privileges, Row Security Policies, SSL, pgcrypto. https://www.postgresql.org/docs/17/
10. ORACLE. *MySQL 8.4 Reference Manual*: Security, Access Control, Password Management, validate_password, InnoDB Data-at-Rest Encryption, Encrypted Connections. https://dev.mysql.com/doc/refman/8.4/en/
11. MICROSOFT. *SQL Server 2022 Security Documentation*: Authentication, Permissions, Row-Level Security, Dynamic Data Masking, TDE, Always Encrypted, SQL Server Audit. https://learn.microsoft.com/sql/relational-databases/security/
12. ORACLE. *Oracle Database 23ai Security Guide*: Managing Security for Oracle Database Users, VPD, Data Redaction, TDE, Unified Auditing. https://docs.oracle.com/en/database/oracle/oracle-database/23/dbseg/

**Segurança geral**

13. OWASP. *SQL Injection Prevention Cheat Sheet*. https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html
14. WU, T. *The SRP Authentication and Key Exchange System*. RFC 2945, IETF, 2000.
15. BRASIL. Lei nº 13.709/2018 (Lei Geral de Proteção de Dados Pessoais, LGPD).

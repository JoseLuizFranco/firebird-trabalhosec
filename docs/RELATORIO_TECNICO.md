# Segurança Avançada em Sistemas Gerenciadores de Bancos de Dados: Firebird 5.0

**Disciplina:** Tópicos de Bancos de Dados
**Tema:** Análise Comparativa dos Mecanismos de Segurança em SGBDs Relacionais
**Grupo 5:** Firebird
**Integrantes:** _(preencher)_
**SGBD, versão e edição pesquisadas:** Firebird 5.0.4.1812 (`LI-V5.0.4.1812`), edição única open source (licença IDPL/IPL), arquitetura **SuperServer**, Linux x86-64, imagem Docker oficial `firebirdsql/firebird:5`
**Banco de experimentos:** Portal B2B (modelo construído pelo grupo, descrito na seção 2)

---

## Sumário

1. Introdução e metodologia
2. Ambiente de laboratório e banco Portal B2B
3. A. Autenticação e gerenciamento de usuários
4. B. Autorização e controle de privilégios
5. C. Segurança em nível de objetos, colunas e registros
6. D. Criptografia e proteção dos dados
7. E. Auditoria e monitoramento
8. F. Segurança de funções, procedimentos e execução de comandos
9. G. Segurança transacional e recuperação
10. Demonstrações práticas: resumo dos resultados
11. Análise comparativa com PostgreSQL, MySQL, SQL Server e Oracle
12. Limitações encontradas e alternativas adotadas
13. Recomendações de endurecimento (hardening)
14. Conclusão
15. Referências
- Anexo A. Índice de scripts
- Anexo B. Índice de evidências (saídas e prints)

---

## 1. Introdução e metodologia

O Firebird é um SGBD relacional open source derivado do InterBase 6.0 (Borland, 2000). Ele é conhecido pela arquitetura multigeracional (MVCC), pelo baixo custo de administração e por funcionar tanto como servidor quanto embarcado. A série 3.0 reformulou a segurança: autenticação por plugins com SRP, criptografia de protocolo e banco de segurança próprio. A série 4.0 acrescentou privilégios de sistema, `SQL SECURITY`, funções criptográficas e replicação. A série 5.0, estudada aqui, mantém esse modelo e acrescenta melhorias de desempenho e de operação.

**Metodologia.** O grupo:

1. leu a documentação oficial (Language Reference 5.0, Release Notes 3.0, 4.0 e 5.0, e os comentários de `firebird.conf` e `fbtrace.conf` da própria distribuição);
2. montou um ambiente reproduzível em Docker com o servidor endurecido;
3. criou o banco **Portal B2B** e oito roteiros de demonstração em SQL, shell e Python;
4. **executou todos os roteiros** e salvou as saídas brutas em `evidencias/saidas/`;
5. gerou os prints em `evidencias/prints/` diretamente dessas saídas, sem digitar nenhum resultado à mão;
6. comparou o observado com o documentado e com os outros quatro SGBDs.

Tudo é reexecutável com dois comandos (veja o `README.md`). Os horários das saídas correspondem à execução de 06/12/2026.

---

## 2. Ambiente de laboratório e banco Portal B2B

### 2.1 Servidor

Arquivo `ambiente/docker-compose.yml`. A imagem oficial aceita variáveis `FIREBIRD_CONF_<chave>`, que reescrevem o `firebird.conf`:

| Parâmetro | Valor usado | Efeito |
|---|---|---|
| `AuthServer` | `Srp256` | Aceita apenas SRP com SHA-256. `Legacy_Auth` e `Srp` (SHA-1) ficam desligados |
| `WireCrypt` | `Required` | Recusa clientes que não cifram o canal |
| `WireCryptPlugin` | `ChaCha64, ChaCha, Arc4` | Ordem de preferência das cifras de protocolo |
| `AuditTraceConfigFile` | `/opt/firebird/audit/fbaudit.conf` | Liga a auditoria de sistema (trace) quando o servidor inicia |

O arquivo `ambiente/config/fbaudit.conf` define o que é auditado: conexões, comandos SQL concluídos, execução de procedures, erros e serviços (gbak, gfix etc.).

Um segundo contêiner (`ambiente/cliente-python`) traz o driver oficial `firebird-driver` para as demos que exigem duas sessões simultâneas e para a simulação de SQL Injection na aplicação. A captura de pacotes usa a imagem `nicolaka/netshoot` (tcpdump).

### 2.2 Modelo de dados

```
EMPRESAS (ID, CNPJ, RAZAO_SOCIAL, TIPO C/F, LOGIN_PORTAL)
   ├── CONTATOS (NOME, EMAIL, CPF, TELEFONE)            dados pessoais (LGPD)
   ├── DADOS_BANCARIOS (BANCO, AGENCIA, CONTA_CIFRADA, CONTA_HASH)   sigiloso
   ├── PRODUTOS (SKU, DESCRICAO, PRECO_VENDA, CUSTO, ESTOQUE)       CUSTO = confidencial
   └── PEDIDOS (CLIENTE_ID, FORNECEDOR_ID, STATUS, VALOR_TOTAL, CRIADO_POR)
          └── ITENS_PEDIDO (PRODUTO_ID, QTD, PRECO_UNIT)
```

A integridade é declarativa: domínios `D_CNPJ` e `D_CPF` (validados com `SIMILAR TO`), `D_VALOR >= 0`, `D_STATUS` com valores fixos, chaves estrangeiras e `CHECK (ESTOQUE >= 0)`. O trigger `TBI_PEDIDOS` preenche o ID e força `CRIADO_POR = CURRENT_USER`, para que o autor de um pedido não possa ser falsificado (script `01_schema_portal_b2b.sql`).

> **Observação.** O enunciado recomenda o "Banco de Dados do Portal B2B". Como o grupo não recebeu o script original, criou um modelo equivalente com as entidades típicas de um portal B2B. Para usar o banco oficial, basta trocar o script 01 e ajustar os nomes de tabela nos demais.

### 2.3 Perfis (atores)

| Usuário | Role(s) | Perfil |
|---|---|---|
| `ANA_GERENTE` | `R_GERENTE` (DEFAULT), `R_FINANCEIRO` (DEFAULT) | Manutenção completa dos dados de negócio e acesso financeiro |
| `BRUNO_VENDAS` | `R_VENDEDOR` (DEFAULT) | Lê o catálogo, cria pedidos e altera só o STATUS |
| `CARLOS_ANALISTA` | `R_ANALISTA` (DEFAULT) | BI: views agregadas e mascaradas |
| `CLI_ALFA`, `CLI_BETA` | `R_PORTAL_CLIENTE` (DEFAULT) | Clientes do portal: veem apenas os próprios pedidos |
| `DIANA_AUDITORA` | `R_AUDITOR` (não default; conecta com `-role`) | Lê logs e monitora sessões |
| `INTRUSO` | nenhuma | Usuário válido no servidor, sem nenhum privilégio no banco |

---

## 3. A. Autenticação e gerenciamento de usuários

### 3.1 Como o Firebird autentica

A autenticação do Firebird 3+ é feita por **plugins**, listados em `AuthServer` (servidor) e `AuthClient` (cliente). O cliente e o servidor percorrem a lista até encontrar um plugin em comum.

| Plugin | Descrição | Uso recomendado |
|---|---|---|
| `Srp256` | SRP-6a (Secure Remote Password) com SHA-256. É o padrão do FB 4+ | Sim, é o que usamos |
| `Srp` | SRP com SHA-1 (padrão do FB 3) | Só para compatibilidade |
| `Win_Sspi` | Autenticação integrada do Windows (NTLM/Kerberos via SSPI) | Ambientes com Active Directory |
| `Legacy_Auth` | Método do FB 2.x: hash DES, senha limitada a 8 caracteres | Não. Só para clientes antigos |

O **SRP** é um protocolo de *prova de conhecimento de senha*:

- a senha **nunca trafega**, nem cifrada; cliente e servidor provam um ao outro que conhecem o mesmo segredo;
- o servidor guarda apenas um **verificador** e um **salt** no banco de segurança `security5.fdb` (tabela `PLG$SRP`), nunca a senha;
- do protocolo resulta uma **chave de sessão**, usada também para cifrar o canal (WireCrypt). Isso liga autenticação e criptografia de rede.

**Mapeamentos.** `CREATE MAPPING` associa identidades externas (usuário ou grupo do Windows, ou usuário de outro plugin) a usuários ou roles do Firebird, inclusive de forma global (`CREATE GLOBAL MAPPING`). É assim que se integra o Firebird ao Active Directory.

**Bancos de segurança.** Por padrão todos os bancos do servidor usam `security5.fdb`. Pelo `databases.conf` um banco pode ter o próprio banco de segurança (parâmetro `SecurityDatabase`), ou até usar a si mesmo como banco de segurança, isolando os usuários de uma aplicação.

### 3.2 Criação, alteração e remoção de usuários

Desde o FB 3 tudo é feito com SQL (o utilitário `gsec` está obsoleto). Script `02_demo1_usuarios_privilegios.sql`:

```sql
CREATE USER ANA_GERENTE PASSWORD 'Ana#Gerente2026' FIRSTNAME 'Ana' LASTNAME 'Gerente' USING PLUGIN Srp;
ALTER  USER BRUNO_VENDAS SET TAGS (DEPARTAMENTO = 'COMERCIAL', MATRICULA = '1042'); -- atributos livres
ALTER  USER TEMP_ESTAGIARIO INACTIVE;          -- conta bloqueada, não loga
ALTER  USER ANA_GERENTE PASSWORD 'nova';       -- troca de senha (o próprio usuário pode trocar a sua)
DROP   USER TEMP_ESTAGIARIO;
CREATE OR ALTER USER ...;                      -- idempotente
ALTER  USER X GRANT ADMIN ROLE;                -- X passa a poder gerenciar usuários
```

As consultas usam as tabelas virtuais `SEC$USERS` e `SEC$USER_ATTRIBUTES`. Um usuário comum vê só a própria linha; SYSDBA e administradores veem todas.

![Usuários criados, atributos e conta inativa](../evidencias/prints/01_usuarios_sec_users.png)

**Quem administra:** `SYSDBA`, usuários com `ADMIN ROLE` no banco de segurança, e quem conecta com a role `RDB$ADMIN` (que pode ser concedida por banco). O dono de um banco tem controle total sobre ele.

### 3.3 Gerenciamento de senhas: o que foi observado

| Aspecto | Resultado |
|---|---|
| Armazenamento | Verificador SRP + salt. A senha não é recuperável |
| Mensagem de erro | **Idêntica** para senha errada e usuário inexistente (`Your user name and password are not defined...`). O sistema não revela quais usuários existem (evidência `02c_demo1_falhas_login.txt`) |
| Força bruta | Após **4 falhas seguidas** do mesmo endereço, o servidor passou a **atrasar a resposta em 8 s** (medido em `08d_forca_bruta_atraso.txt`) |
| Política de complexidade, expiração e histórico | **Não existe nativamente** |
| Bloqueio de conta (lockout) | **Não existe nativamente**. Só o bloqueio manual (`ALTER USER ... INACTIVE`) |

![Ataque de dicionário: atraso de 8 s na 4ª tentativa](../evidencias/prints/23_forca_bruta.png)

**Alternativas para a falta de política de senha:** (1) delegar a autenticação ao AD via `Win_Sspi` + `CREATE MAPPING`, herdando a política do domínio; (2) validar a senha na aplicação ou no portal de troca de senha; (3) escrever um plugin de autenticação próprio (API pública); (4) monitorar as falhas pela camada de rede/firewall (fail2ban), porque, como mostramos na seção 7, as falhas de senha não aparecem no trace.

### 3.4 Achado: não existe privilégio CONNECT

No Firebird, **qualquer usuário válido do servidor consegue conectar em qualquer banco** do servidor. O `INTRUSO`, sem nenhum GRANT, conectou, foi recusado ao ler `EMPRESAS`, mas **leu o catálogo do sistema** (63 tabelas de sistema visíveis), ou seja, nomes de tabelas, colunas, procedures e o código-fonte de views e rotinas que não estejam ocultos.

![Usuário sem GRANT conecta e lê o catálogo](../evidencias/prints/29_intruso_sem_grant_conecta.png)

**Alternativa implementada (seção 7):** trigger `ON CONNECT` com lista de permissão, que só aceita usuários com alguma role no banco. Outras opções: banco de segurança exclusivo por aplicação, ou isolar o servidor por firewall.

---

## 4. B. Autorização e controle de privilégios

### 4.1 Modelo

O controle de acesso do Firebird é **discricionário (DAC)**, baseado em GRANT/REVOKE e guardado na tabela de sistema `RDB$USER_PRIVILEGES`. Quem cria um objeto é seu **dono** e tem todos os privilégios sobre ele. Os demais começam sem nenhum.

| Privilégio | Aplica-se a | Observação |
|---|---|---|
| `SELECT`, `INSERT`, `DELETE` | tabelas, views | não existem por coluna |
| `UPDATE`, `REFERENCES` | tabelas, views | **também por coluna**: `GRANT UPDATE (STATUS) ON PEDIDOS` |
| `EXECUTE` | procedures, funções, packages | |
| `USAGE` | sequences, exceptions, domínios, charsets, collations | FB 3+ |
| `CREATE`, `ALTER ANY`, `DROP ANY` | tipos de objeto (TABLE, VIEW, PROCEDURE...) | privilégios de metadados (DDL), FB 3+ |
| `ALL` | tabelas | SELECT, INSERT, UPDATE, DELETE e REFERENCES |
| Privilégios de sistema | roles | FB 4+: ex.: `USER_MANAGEMENT`, `MONITOR_ANY_ATTACHMENT`, `TRACE_ANY_ATTACHMENT`, `READ_RAW_PAGES`, `CREATE_DATABASE`, `USE_GBAK_UTILITY` |

Os privilégios podem ser concedidos a `USER`, `ROLE`, `GROUP` (grupo do SO via mapping) e, de forma particular ao Firebird, **a objetos**: `PROCEDURE`, `FUNCTION`, `PACKAGE`, `TRIGGER` e `VIEW`. Usamos isso para que o trigger de pedidos pudesse usar a sequence sem que os usuários tivessem USAGE nela:

```sql
GRANT USAGE ON SEQUENCE SEQ_PEDIDOS TO TRIGGER TBI_PEDIDOS;
```

(Esse detalhe só apareceu no teste: o primeiro INSERT do vendedor falhou com `no permission for USAGE access to GENERATOR SEQ_PEDIDOS`, porque triggers são `SQL SECURITY INVOKER` por padrão.)

### 4.2 GRANT, REVOKE e roles

```sql
CREATE ROLE R_VENDEDOR;
GRANT SELECT ON EMPRESAS TO ROLE R_VENDEDOR;
GRANT SELECT, INSERT ON PEDIDOS TO ROLE R_VENDEDOR;
GRANT UPDATE (STATUS) ON PEDIDOS TO ROLE R_VENDEDOR;
GRANT SELECT ON V_CATALOGO TO ROLE R_VENDEDOR;       -- view sem a coluna CUSTO
GRANT DEFAULT R_VENDEDOR TO USER BRUNO_VENDAS;        -- ativa no login (FB 4+)

CREATE ROLE R_AUDITOR SET SYSTEM PRIVILEGES TO MONITOR_ANY_ATTACHMENT, TRACE_ANY_ATTACHMENT;
GRANT R_AUDITOR TO USER DIANA_AUDITORA;               -- sem DEFAULT: só vale com -role R_AUDITOR
```

- **Roles DEFAULT (FB 4+):** são aplicadas automaticamente na conexão. Um detalhe observado: `CURRENT_ROLE` continua mostrando `NONE`, mas `RDB$ROLE_IN_USE('R_VENDEDOR')` retorna `TRUE` e os privilégios valem (print 03).
- **Roles sem DEFAULT** valem só quando o usuário conecta com `-role` ou executa `SET ROLE`. Isso é útil para privilégios sensíveis que devem ser assumidos de forma consciente (como na auditoria).
- **WITH GRANT OPTION** permite repassar o privilégio, e **WITH ADMIN OPTION** permite repassar a role.
- **REVOKE** remove o privilégio. `REVOKE ALL ON ALL FROM USER x` remove tudo de um usuário, e `GRANTED BY` revoga o que foi concedido por outro usuário.

![Privilégios por role no dicionário de dados](../evidencias/prints/02_privilegios_roles.png)

### 4.3 Princípio do menor privilégio no Portal B2B

1. Nenhum usuário de aplicação é dono de objetos; o dono (SYSDBA no laboratório; em produção, um usuário "owner" dedicado) não é usado pela aplicação.
2. Tabelas sensíveis (`CONTATOS`, `DADOS_BANCARIOS`, `PRODUTOS.CUSTO`) **não são concedidas** diretamente a ninguém. O acesso passa por views (mascaramento, recorte de colunas e de linhas) ou por rotinas `DEFINER` com regras.
3. Privilégio de coluna onde existe (UPDATE de STATUS).
4. Privilégios de sistema dados a roles específicas (auditoria) em vez de dar SYSDBA.
5. Roles sensíveis sem DEFAULT.

### 4.4 Resultados: Demos 1 e 2

| Operação de BRUNO_VENDAS | Resultado |
|---|---|
| Ler o catálogo pela view `V_CATALOGO` | Permitido |
| `INSERT` em `PEDIDOS` | Permitido (`CRIADO_POR` gravado como `BRUNO_VENDAS` pelo trigger) |
| `UPDATE PEDIDOS SET STATUS` | Permitido |
| `DELETE FROM PEDIDOS` | Negado: `no permission for DELETE access to TABLE PEDIDOS` |
| `UPDATE PEDIDOS SET VALOR_TOTAL` | Negado: `no permission for UPDATE access to COLUMN PEDIDOS.VALOR_TOTAL` |
| `SELECT` em `PRODUTOS`, `DADOS_BANCARIOS`, `CONTATOS` | Negado |
| `CREATE TABLE`, `DROP TABLE` | Negado (`No permission for CREATE TABLE operation`) |
| `GRANT DELETE ... TO USER BRUNO_VENDAS` (autoconcessão) | Negado (sem grant option) |
| `SET ROLE R_GERENTE` | Negado (`Role R_GERENTE is invalid or unavailable`) |
| `CREATE USER` | Negado (não é administrador) |

Todas as negações retornam **SQLSTATE 28000** e indicam o usuário efetivo (`-Effective user is BRUNO_VENDAS`), o que facilita o diagnóstico.

![Operações permitidas](../evidencias/prints/03_bruno_permitido.png)
![Operações negadas](../evidencias/prints/04_bruno_negado.png)
![DDL e escalada bloqueadas](../evidencias/prints/05_bruno_negado_ddl_escalada.png)

---

## 5. C. Segurança em nível de objetos, colunas e registros

### 5.1 Objetos

Cada tipo de objeto tem seu privilégio: tabelas e views (S/I/U/D/R), rotinas (EXECUTE), sequences e exceptions (USAGE), além dos privilégios de DDL. Uma view tem privilégios próprios sobre as tabelas que lê, por isso o usuário pode receber SELECT **só na view**, sem acesso à tabela base. Esse é o principal mecanismo de restrição do Firebird.

### 5.2 Colunas

- **Escrita:** nativa para `UPDATE` e `REFERENCES` por coluna.
- **Leitura:** **não há** `GRANT SELECT (coluna)`. Alternativa: **views** que omitem a coluna (ex.: `V_CATALOGO` sem `CUSTO`) ou que a mascaram (`V_CONTATOS_MASCARADOS`).

### 5.3 Registros (Row-Level Security)

O Firebird 5 **não possui RLS nativo**: não tem `CREATE POLICY` como o PostgreSQL nem VPD como o Oracle. A alternativa implementada (script `04_demo3_rls_setup.sql`) tem quatro peças:

```sql
-- (a) função DEFINER: descobre a empresa do usuário autenticado
CREATE FUNCTION FN_MINHA_EMPRESA RETURNS INTEGER SQL SECURITY DEFINER AS
BEGIN
  RETURN (SELECT ID FROM EMPRESAS WHERE LOGIN_PORTAL = CURRENT_USER);
END

-- (b) view filtrada + WITH CHECK OPTION (impede gravar fora do escopo)
CREATE VIEW V_MEUS_PEDIDOS (ID, CLIENTE_ID, FORNECEDOR_ID, DATA_PEDIDO, STATUS, VALOR_TOTAL) AS
  SELECT ID, CLIENTE_ID, FORNECEDOR_ID, DATA_PEDIDO, STATUS, VALOR_TOTAL
  FROM PEDIDOS WHERE CLIENTE_ID = FN_MINHA_EMPRESA()
WITH CHECK OPTION;

-- (c) privilégio somente na view
GRANT SELECT, INSERT ON V_MEUS_PEDIDOS TO ROLE R_PORTAL_CLIENTE;
```

**Limitações encontradas ao construir a solução (todas reproduzidas):**

1. `WITH CHECK OPTION` **não aceita subconsulta** na view: `No subqueries permitted for VIEW WITH CHECK OPTION`. Por isso o filtro foi encapsulado em uma função.
2. View com `WITH CHECK OPTION` e `SELECT P.*` falhou (`Column unknown OLD.*`). É preciso listar as colunas.
3. Um INSERT pela view envia `NULL` explícito ao ID, e colunas `IDENTITY` rejeitam isso. Usamos uma sequence com trigger `BEFORE INSERT`.

**Armadilha de segurança evitada:** guardar a "empresa do usuário" numa variável de contexto `RDB$SET_CONTEXT('USER_SESSION', ...)` (por exemplo, em um trigger ON CONNECT) **não é seguro**, porque o próprio usuário pode chamar `RDB$SET_CONTEXT` e trocar o valor. `CURRENT_USER`, definido pela autenticação, é confiável.

**Resultado (Demo 3):** o mesmo `SELECT * FROM V_MEUS_PEDIDOS` retornou os pedidos 1, 2 e 5 para `CLI_ALFA` e os pedidos 3 e 4 para `CLI_BETA`. O acesso direto a `PEDIDOS` foi negado, e o INSERT em nome da outra empresa foi barrado com `Operation violates CHECK constraint on view or table V_MEUS_PEDIDOS`.

![RLS: CLI_ALFA](../evidencias/prints/06_rls_cli_alfa.png)
![RLS: CLI_BETA](../evidencias/prints/07_rls_cli_beta.png)

### 5.4 Impedir a visualização de dados confidenciais

Para o analista de BI criamos uma view de **mascaramento estático** (não há *Dynamic Data Masking* nativo):

```sql
CREATE VIEW V_CONTATOS_MASCARADOS (EMPRESA, NOME, EMAIL, CPF) AS
  SELECT E.RAZAO_SOCIAL, C.NOME,
         LEFT(C.EMAIL, 2) || '*****' || SUBSTRING(C.EMAIL FROM POSITION('@' IN C.EMAIL)),
         '***.' || SUBSTRING(C.CPF FROM 4 FOR 3) || '.***-**'
  FROM CONTATOS C JOIN EMPRESAS E ON E.ID = C.EMPRESA_ID;
```

E uma view só com totais por fornecedor (`V_VENDAS_POR_FORNECEDOR`), sem pedidos individuais. Os dados mais sensíveis ainda são **cifrados** (seção 6).

![Mascaramento para o analista](../evidencias/prints/08_mascaramento_carlos.png)

---

## 6. D. Criptografia e proteção dos dados

### 6.1 Comunicação cliente-servidor (WireCrypt)

- O parâmetro `WireCrypt` aceita `Disabled`, `Enabled` ou `Required`, no servidor e no cliente. O padrão do servidor é `Required`, e o do cliente, `Enabled`.
- Plugins: **ChaCha64** e **ChaCha** (ChaCha20, FB 4+) e **Arc4** (RC4, legado).
- A **chave** vem da autenticação SRP, por isso não há certificados. Em contrapartida, isso só funciona quando o plugin de autenticação gera chave (SRP sim, Legacy_Auth não).
- **O Firebird não implementa TLS/SSL no protocolo nativo.** O suporte a SSL que existiu em versões de desenvolvimento não faz parte da distribuição. Para exigir TLS com certificado (ex.: política corporativa ou validação de identidade do servidor), a alternativa é tunelar a porta 3050 (stunnel, VPN, SSH) ou usar um proxy TLS.

**Demo 4 (sniffing, script `05d_demo4_captura_rede.sh`).** Subimos dois servidores de teste, um com `WireCrypt = Disabled` e outro com `Required`, e capturamos a porta 3050 com `tcpdump` enquanto um cliente lia um registro com um CPF e um cartão fictícios.

| Servidor | Resultado da captura |
|---|---|
| `Disabled` | **VAZOU**: `CPF 123.456.789-09 Cartao 4111-1111-1111-1111` e o comando `SELECT DADO FROM T` aparecem em texto claro |
| `Required` | Nenhum trecho legível; o payload é ruído cifrado (ChaCha) |

![Sniffing com e sem WireCrypt](../evidencias/prints/13_sniffing_wirecrypt.png)

A sessão confirma o mecanismo negociado: `MON$AUTH_METHOD = Srp256`, `MON$WIRE_ENCRYPTED = true`, `MON$WIRE_CRYPT_PLUGIN = ChaCha64`. O mesmo vale para a variável `RDB$GET_CONTEXT('SYSTEM','WIRE_CRYPT_PLUGIN')`.

### 6.2 Dados armazenados: TDE

O Firebird (3+) traz a **infraestrutura** de criptografia transparente do arquivo de banco: `ALTER DATABASE ENCRYPT WITH <plugin> KEY <nome>`, criptografia de páginas em segundo plano, `KeyHolderPlugin` para entregar a chave e o estado visível em `MON$DATABASE.MON$CRYPT_STATE`. Porém **a distribuição não inclui um plugin de criptografia de produção**, só um exemplo didático no código-fonte. No nosso servidor o comando falhou:

```
ALTER DATABASE ENCRYPT WITH "DbCrypt_example" KEY "chave_lab";
-Crypt plugin DbCrypt_example failed to load
```

**Alternativas válidas:** (1) plugin comercial de terceiros (ex.: IBSurgeon Encryption Plugin / FBCrypt); (2) criptografia do volume ou disco (LUKS/dm-crypt, BitLocker), que protege contra roubo do disco, mas não contra quem acessa o servidor ligado; (3) criptografia de colunas sensíveis (6.3), que protege inclusive contra quem lê o arquivo `.fdb` ou o backup.

![WireCrypt e tentativa de TDE](../evidencias/prints/11_wirecrypt_tde.png)

### 6.3 Criptografia de colunas, hash e assinatura (FB 4+)

| Função | Uso |
|---|---|
| `ENCRYPT` / `DECRYPT` | Cifras de bloco (AES, Anubis, Blowfish, KHAZAD, RC5, RC6, SAFER+, Twofish, XTEA) nos modos ECB, CBC, CFB, OFB e CTR, e cifras de fluxo (ChaCha20, RC4, Sober128) |
| `CRYPT_HASH` | MD5, SHA1, SHA256, SHA512 |
| `HASH` | hash não criptográfico (CRC32 e outros) |
| `RSA_PRIVATE`, `RSA_PUBLIC`, `RSA_ENCRYPT`, `RSA_DECRYPT`, `RSA_SIGN_HASH`, `RSA_VERIFY_HASH` | criptografia assimétrica e assinatura (PSS) |
| `GEN_UUID`, `BASE64_ENCODE`, `HEX_ENCODE` | IV aleatório e codificação |

**Desenho adotado para a conta bancária** (`05_demo4_criptografia.sql`):

- **AES-256 em modo CTR**, com **IV aleatório por registro** (`GEN_UUID()`, 16 bytes) gravado junto do texto cifrado (`IV || cifra`);
- a **chave não fica no banco**: a aplicação a entrega à sessão em `RDB$SET_CONTEXT('USER_SESSION','CHAVE_AES', ...)` (em produção ela viria de um cofre de segredos/KMS);
- gravação e leitura só pelas rotinas `SP_GRAVAR_CONTA` / `FN_LER_CONTA` (`SQL SECURITY DEFINER`), que exigem a role `R_FINANCEIRO`. Ninguém tem SELECT na tabela;
- uma coluna **SHA-256** permite buscar por igualdade sem decifrar.

Resultados: o armazenado é ilegível (`86E759BA...`); com a chave certa volta `00012345-6`; com a chave errada volta lixo binário; Bruno (sem `R_FINANCEIRO`) recebe `no permission for EXECUTE access to FUNCTION FN_LER_CONTA`. No backup `.fbk` a conta **não aparece** em claro (seção 9).

![AES-256 + hash](../evidencias/prints/09_cripto_aes_hash.png)

**Assinatura digital RSA-2048.** Cada pedido foi assinado sobre `SHA-256(ID|CLIENTE|VALOR)`. Ao alterar o valor do pedido 1 diretamente na tabela, `RSA_VERIFY_HASH` passou de `TRUE` para `FALSE`, detectando a adulteração. Um cuidado observado: gerar `RSA_PRIVATE` dentro de uma subconsulta fez a expressão ser avaliada duas vezes (chave pública de outro par), e a verificação falhou. A geração foi movida para um `EXECUTE BLOCK` com variável.

![RSA detecta adulteração](../evidencias/prints/10_cripto_rsa_assinatura.png)

**Limitações:** chave por sessão em variável de contexto ainda é vista pelo processo servidor e pode aparecer em logs se o SQL for registrado com literais (prefira parâmetros); colunas cifradas não são indexáveis por faixa; rotação de chaves é responsabilidade da aplicação.

---

## 7. E. Auditoria e monitoramento

### 7.1 Mecanismos

| Camada | Recurso | O que registra | Onde consultar |
|---|---|---|---|
| Sistema | **System Audit** (`AuditTraceConfigFile`) | conexões e desconexões, transações, SQL (com plano e estatísticas), procedures e triggers, erros e avisos, serviços (backup, validação...). Inclui usuário, role, IP, protocolo e processo cliente | arquivo de log (ex.: `/var/log/fbaudit/audit_portal_b2b.log`) |
| Sistema | **User Trace** (Services API / `fbtracemgr`) | o mesmo, sob demanda, por sessão de trace | saída do `fbtracemgr` |
| Banco | **MON$** (`MON$ATTACHMENTS`, `MON$TRANSACTIONS`, `MON$STATEMENTS`, `MON$IO_STATS`...) | estado atual: quem está conectado, de onde, com qual autenticação e cifra, o que executa | SQL |
| Banco | **Triggers** DML, DDL (`ON ANY DDL STATEMENT`) e de banco (`ON CONNECT`, `ON DISCONNECT`, `ON TRANSACTION ...`) | o que o DBA decidir, inclusive valores antigos e novos | tabelas de log |
| Servidor | `firebird.log` | erros do servidor, validações, falhas internas | arquivo |

O **System Audit** começa junto com o servidor e escreve fora do banco. Não pode ser desligado por SQL, o que o torna adequado para auditoria. O User Trace pode ser iniciado por SYSDBA ou por quem tem `TRACE_ANY_ATTACHMENT` (só vê as próprias sessões sem esse privilégio).

### 7.2 O que implementamos (script `06_demo5_auditoria_setup.sql`)

1. **`TRG_AUD_PEDIDOS` / `TRG_AUD_PRODUTOS`** (`AFTER INSERT OR UPDATE OR DELETE`, `SQL SECURITY DEFINER`): gravam usuário, role, IP, processo, operação, chave e **valor antigo → novo**. Como são DEFINER, gravam no log mesmo que o usuário **não** tenha INSERT na tabela de auditoria, e por isso ele não consegue forjar registros.
2. **`TRG_AUD_IMUTAVEL`**: torna `AUDITORIA_LOG` *append-only* (UPDATE e DELETE geram exceção).
3. **`TRG_AUD_DDL`** (`AFTER ANY DDL STATEMENT`): registra criação e alteração de estrutura com o texto SQL (`RDB$GET_CONTEXT('DDL_TRIGGER','SQL_TEXT')`).
4. **`TRG_ON_CONNECT`**: registra **toda conexão** em `LOG_CONEXOES` (`IN AUTONOMOUS TRANSACTION`, para que o registro persista mesmo quando a conexão é recusada) e **bloqueia** usuários sem role no banco. Isso supre a ausência de privilégio CONNECT (seção 3.4).
5. Role **`R_AUDITOR`** com `MONITOR_ANY_ATTACHMENT` e `TRACE_ANY_ATTACHMENT` e SELECT apenas nos logs.

### 7.3 Resultados (Demo 5)

- A trilha mostra o reajuste de preço e custo (`150.00 -> 165.00 | custo 98.00 -> 101.00`), o "desconto suspeito" do pedido 1 (`1500.00 -> 900.00`), o cancelamento e a exclusão do pedido 2 e os DDLs, com usuário, IP e horário.
- `LOG_CONEXOES` registrou o `INTRUSO` como **BLOQUEADO**, com IP, método `Srp256` e cifra `ChaCha64`. O intruso recebeu `E_ACESSO_NEGADO`.
- Ana tentou `DELETE FROM AUDITORIA_LOG` e `INSERT` falsos e foi negada. Diana (auditora) também não consegue apagar.
- Diana, com `MONITOR_ANY_ATTACHMENT`, viu em `MON$ATTACHMENTS` a sessão do Bruno aberta em paralelo, com endereço, método de autenticação e cifra.
- O arquivo de System Audit registrou cada `ATTACH`, cada comando e **cada erro de permissão** (`ERROR AT JStatement::prepare ... no permission for DELETE access to TABLE PEDIDOS ... Effective user is BRUNO_VENDAS`).

![Trilha de auditoria](../evidencias/prints/14_auditoria_trilha.png)
![Log imutável e intruso bloqueado](../evidencias/prints/15_auditoria_tentativas_apagar.png)
![Arquivo de auditoria de sistema](../evidencias/prints/16_trace_audit_log.png)

### 7.4 Achado: falhas de login não aparecem no trace

Nos testes com a 5.0.4, nem as **tentativas com senha errada** nem a **conexão recusada pelo trigger ON CONNECT** geraram eventos no arquivo de System Audit (só conexões bem-sucedidas e erros dentro de sessões aparecem). Por isso, para *detectar tentativas de acesso não autorizado*, recomendamos combinar:

- `LOG_CONEXOES` (trigger ON CONNECT com transação autônoma), para usuários válidos que não deveriam entrar;
- monitoramento de rede ou firewall (contagem de conexões curtas na 3050, fail2ban), para força bruta de senha;
- os erros de permissão do trace, para usuários autenticados testando o que podem acessar.

---

## 8. F. Segurança de funções, procedimentos e execução de comandos

### 8.1 Controle de execução

Executar uma procedure ou função exige `EXECUTE` (`GRANT EXECUTE ON PROCEDURE X TO ROLE R`). Packages recebem `EXECUTE` como unidade.

### 8.2 Executar com privilégios diferentes dos de quem chama

Desde o FB 4, cada procedure, função, trigger, package ou tabela pode declarar:

- **`SQL SECURITY INVOKER`** (padrão): a rotina usa os privilégios de quem chama **mais** os privilégios concedidos ao próprio objeto (`GRANT ... TO PROCEDURE`);
- **`SQL SECURITY DEFINER`**: a rotina usa os privilégios do **dono**;
- o padrão do banco pode ser mudado com `ALTER DATABASE SET DEFAULT SQL SECURITY DEFINER`;
- o inventário está em `RDB$PROCEDURES.RDB$SQL_SECURITY` e `RDB$FUNCTIONS.RDB$SQL_SECURITY` (consultado no script 07).

**Demo 6** (`07_demo6_procedures_setup.sql` + `07b`): Bruno não tem UPDATE em PRODUTOS.

| Chamada | Resultado |
|---|---|
| `UPDATE PRODUTOS ...` direto | Negado. O Firebird checa primeiro o SELECT exigido pelo WHERE e pela expressão |
| `SP_REAJUSTE_DEFINER('DLT-001', 5)` | **Permitido** (32.00 → 33.60): acesso controlado pela rotina |
| `SP_REAJUSTE_DEFINER('DLT-001', 50)` | Negado pela **regra de negócio** (`E_REAJUSTE_INVALIDO`, máximo de 10%) |
| `SP_REAJUSTE_INVOKER('DLT-001', 5)` | Negado: roda com os privilégios do Bruno |

![DEFINER x INVOKER](../evidencias/prints/17_definer_invoker.png)

### 8.3 Riscos

- **DEFINER + SQL dinâmico concatenado = injeção com privilégios do dono.** A procedure `SP_BUSCA_VULNERAVEL` monta `'... WHERE SKU = ''' || P_SKU || ''''`. Com `x' UNION SELECT SKU, 'CUSTO SIGILOSO: ' || CUSTO, CUSTO FROM PRODUTOS --`, Bruno leu o **CUSTO**, e com outro UNION leu **CPFs e e-mails** de `CONTATOS`, tabelas a que ele não tem acesso. O código injetado rodou como SYSDBA.
- Rotinas DEFINER esquecidas após mudanças de requisito ("privilégio fantasma").
- `EXECUTE STATEMENT ... ON EXTERNAL DATA SOURCE` permite conectar em outros bancos a partir do servidor; restrinja quem pode criar rotinas.
- UDRs/UDFs externas (código nativo carregado no servidor) são controladas pelo `UdrEngine`/`UdfAccess` do `firebird.conf`. Mantenha `UdfAccess = None`.

![SQL Injection em procedure DEFINER](../evidencias/prints/18_sql_injection_procedure.png)

### 8.4 Prevenção de SQL Injection

1. **Parâmetros**: no PSQL, `EXECUTE STATEMENT ('... WHERE SKU = :SKU') (SKU := P_SKU)`; no cliente, `cur.execute("... WHERE CNPJ = ?", [valor])`. O comando é **preparado antes** de o valor chegar e não pode mudar de estrutura. Na demo a entrada maliciosa retornou 0 linhas ou erro de tamanho do parâmetro, nunca execução.
2. **SQL estático** em PSQL sempre que possível (só use dinâmico quando inevitável).
3. **Menor privilégio** na conta da aplicação: no teste em Python (`07c`), o UNION contra `CONTATOS` **falhou** porque a conta não tinha SELECT ali (defesa em profundidade). O UNION contra `PEDIDOS` funcionou porque havia SELECT.
4. Evitar `DEFINER` em rotinas que montam SQL. Se for inevitável, validar a entrada com listas brancas.
5. Revogar a execução de rotinas vulneráveis (feito na Demo 7).

![SQL Injection na aplicação](../evidencias/prints/19_sql_injection_python.png)

---

## 9. G. Segurança transacional e recuperação

### 9.1 ACID e a arquitetura multigeracional

O Firebird guarda **versões de registro** no próprio arquivo `.fdb` (MVCC). Cada transação recebe um número, e o estado de cada transação (ativa, confirmada, desfeita, em limbo) fica nas páginas TIP. Quem lê enxerga a versão adequada ao seu isolamento, sem bloquear quem escreve.

| Propriedade | Como é garantida |
|---|---|
| **Atomicidade** | Uma transação ou um bloco PSQL (`EXECUTE BLOCK`, procedure) é tudo ou nada. Um erro em comando dentro do bloco desfaz o bloco inteiro. Em isql, um comando com erro é desfeito sozinho (atomicidade por comando), e a aplicação deve decidir o `ROLLBACK` da transação. `SAVEPOINT` desfaz uma parte |
| **Consistência** | Domínios, CHECK, NOT NULL, PK, FK, UNIQUE e triggers, verificados em cada comando |
| **Isolamento** | `SNAPSHOT` (padrão do isql: leitura estável), `SNAPSHOT TABLE STABILITY` (bloqueia as tabelas para escrita de outros), `READ COMMITTED` com `READ CONSISTENCY` (padrão no FB 4+ via `ReadConsistency = 1`), `RECORD_VERSION` e `NO RECORD_VERSION`. Opções `WAIT`, `NO WAIT` e `LOCK TIMEOUT` |
| **Durabilidade** | `Forced Writes` (gravação síncrona; `MON$FORCED_WRITES = 1` confirmado) e escrita cuidadosa (*careful write*): as páginas são gravadas em ordem que mantém o arquivo consistente, por isso **não há log de redo** para reprocessar |

### 9.2 Concorrência (`09b_demo8_concorrencia.txt`)

- **Leitura repetível:** B em `SNAPSHOT` leu estoque 900; A subtraiu 100 e confirmou; B continuou vendo 900 até iniciar nova transação (800).
- **Sem leitura suja:** em `READ COMMITTED`, B não viu o +100 de A antes do COMMIT, e viu depois.
- **Sem atualização perdida:** com A e B alterando o mesmo pedido, B recebeu `deadlock / update conflicts with concurrent update / concurrent transaction number is ...`.
- **Rollback em erro:** o 2º INSERT violou o domínio `D_VALOR` e a aplicação desfez a transação inteira (contagem de pedidos inalterada).

![Concorrência e MVCC](../evidencias/prints/25_concorrencia_mvcc.png)

### 9.3 Comportamento diante de falhas

- **Bloco atômico** (`09_demo8_transacoes.sql`): pedido com dois itens em que o segundo estoura o estoque: `Operation violates CHECK constraint ... on table PRODUTOS`, e **nada** foi gravado (estoques e contagem iguais). A sequence avança mesmo assim, porque sequences não são transacionais.
- **Queda do servidor** (`09c_demo8_queda_servidor.sh`): uma sessão inseriu 1000 pedidos e zerou um estoque **sem COMMIT**, e o servidor foi morto com `kill -9`. Após reiniciar: 6 pedidos e estoque 500 (estado anterior), e `gfix -validate -full` terminou com `0 errors, 0 warnings, 0 fixed`. A transação interrompida passa a ser "morta" e suas versões são ignoradas e depois limpas (*garbage collection*/*sweep*), sem etapa de recuperação.

![Queda do servidor](../evidencias/prints/26_queda_servidor.png)
![Atomicidade e consistência](../evidencias/prints/24_atomicidade.png)

### 9.4 Backup e recuperação

| Ferramenta | Tipo | Características |
|---|---|---|
| `gbak` | Lógico | Online, consistente (snapshot), portável entre plataformas e versões. Valida a estrutura, recria índices e compacta. `-se host:service_mgr` executa no servidor. FB 4+: `-ZIP` e `-CRYPT/-KEYHOLDER` (exige plugin de criptografia) |
| `nbackup` | Físico, incremental | Níveis 0 (completo), 1, 2... (diferenciais). Rápido para bancos grandes. Também permite bloquear o banco (`-L`/`-N`) para cópia por snapshot de sistema de arquivos |
| Replicação (FB 4+) | Contínua | Réplica síncrona ou assíncrona por journal (`replication.conf`) para alta disponibilidade |

O Firebird **não oferece PITR** (recuperação a um instante arbitrário) como o PostgreSQL. A aproximação é combinar nbackup incremental frequente com o journal de replicação assíncrona.

### 9.5 Protegendo os arquivos de backup (`10_backup_seguro.sh`)

**Risco demonstrado:** o `.fbk` não é cifrado. `strings portal_b2b.fbk` revelou nomes, e-mails e **CPFs**. Além disso, quem tem o arquivo pode restaurá-lo em **outro servidor onde é SYSDBA**, contornando todos os GRANTs. Os privilégios viajam no backup (36 GRANTs restaurados), mas o administrador do novo servidor é dono de tudo. A conta bancária, cifrada na aplicação, **não apareceu** (0 ocorrências), o que mostra o valor da criptografia de coluna.

**Medidas aplicadas e verificadas:**

1. Cifrar o backup: `openssl enc -aes-256-cbc -pbkdf2 -iter 200000` (0 ocorrências legíveis no arquivo cifrado);
2. Integridade: `sha256sum` (verificação `OK`);
3. Permissões: `chmod 600`, dono `firebird`;
4. Senha do backup em cofre de segredos, nunca no script;
5. **Testar a restauração** (decifrar e `gbak -c` em banco novo: 4 empresas, 6 pedidos e 15 registros de log restaurados);
6. Cópia fora do servidor (regra 3-2-1) e registro do serviço de backup no `audit_services.log`.

![Backup: risco e proteção](../evidencias/prints/27_backup.png)

---

## 10. Demonstrações práticas: resumo

| # | Demonstração (exigência do enunciado) | Script(s) | Resultado-chave |
|---|---|---|---|
| 1 | Criação de usuários e privilégios (dois ou mais níveis) | 02, 02b | 7 usuários, 6 roles, privilégios de coluna, DEFAULT e de sistema |
| 2 | Controle de acesso (operação impedida) | 03 | 10 operações negadas com SQLSTATE 28000 |
| 3 | Segurança avançada: RLS alternativo e mascaramento | 04, 04b, 04d | Mesmo SELECT, linhas diferentes; CHECK OPTION barra gravação |
| 4 | Segurança avançada: criptografia | 05, 05b, 05d | AES-256, RSA, sniffing com e sem WireCrypt, TDE indisponível |
| 5 | Segurança avançada: auditoria | 06, 06b, 06d | Trilha valor antigo → novo, log imutável, intruso bloqueado |
| 6 | Segurança avançada: execução controlada e SQL Injection | 07, 07b, python/sql_injection_demo.py | DEFINER x INVOKER; injeção vaza CPF; parâmetros bloqueiam |
| 7 | **Revogação de privilégios** | 08, 08b, python/revogacao_sessao_ativa.py | INSERT, UPDATE e EXECUTE revogados; cascata; cache em sessão aberta |
| 8 | Transações e recuperação | 09, 09b, 09c, 10 | MVCC, conflito, crash sem perda de consistência, backup cifrado |

### 10.1 Detalhe da Demo 7 (revogação)

```sql
REVOKE INSERT ON PEDIDOS FROM ROLE R_VENDEDOR;
REVOKE UPDATE (STATUS) ON PEDIDOS FROM ROLE R_VENDEDOR;
REVOKE EXECUTE ON PROCEDURE SP_BUSCA_VULNERAVEL FROM ROLE R_VENDEDOR;
REVOKE R_FINANCEIRO FROM USER ANA_GERENTE;
```

Em **nova conexão**, Bruno ainda lê `PEDIDOS` (SELECT não foi revogado), mas recebe `no permission` no INSERT, no UPDATE e no EXECUTE da procedure vulnerável. A procedure segura continua disponível. `RDB$USER_PRIVILEGES` mostra o antes e o depois.

**Achado 1: sessões já abertas mantêm os privilégios.** Com duas conexões simultâneas (Python), a sessão antiga do Carlos **continuou** lendo `CONTATOS` após o `REVOKE` + `COMMIT`, enquanto uma sessão nova foi negada. Os privilégios ficam em cache na conexão. **Mitigação demonstrada:** `DELETE FROM MON$ATTACHMENTS WHERE MON$USER = 'CARLOS_ANALISTA'` encerrou a sessão (`connection shutdown`).

**Achado 2: revogação em cascata.** SYSDBA → ANA (`WITH GRANT OPTION`) → ANA concedeu a BRUNO. Ao revogar de ANA, o privilégio de BRUNO **também foi removido**.

![REVOKE](../evidencias/prints/20_revoke.png)
![Após o REVOKE](../evidencias/prints/21_pos_revoke_bruno.png)
![REVOKE x sessão aberta](../evidencias/prints/22_revoke_sessao_ativa.png)

---

## 11. Análise comparativa

Legenda: **●** nativo e completo · **◐** parcial, com plugin/extensão ou só em edição paga · **○** ausente (exige alternativa).

| Mecanismo | Firebird 5.0 | PostgreSQL 17 | MySQL 8.4 (Community) | SQL Server 2022 | Oracle 23ai |
|---|---|---|---|---|---|
| Autenticação | ● SRP-256, Win_Sspi, plugins, mapping | ● SCRAM-SHA-256, cert, LDAP, GSSAPI, pg_hba | ● caching_sha2_password, socket; LDAP/Kerberos ◐ (Enterprise) | ● Windows/Kerberos, SQL, Entra ID | ● senha (SHA-2), Kerberos, PKI, RADIUS, AD/CMU |
| Política de senha e lockout | ○ | ◐ módulo `passwordcheck` (sem lockout) | ● `validate_password`, expiração, `FAILED_LOGIN_ATTEMPTS` | ● herda a política do Windows (`CHECK_POLICY`) | ● `PROFILE` (vida útil, tentativas, complexidade) |
| Roles | ● inclusive DEFAULT e de sistema | ● | ● (8.0+) | ● fixas e definidas pelo usuário | ● |
| Privilégios de coluna | ◐ UPDATE/REFERENCES | ● SELECT/INSERT/UPDATE/REFERENCES | ● SELECT/INSERT/UPDATE/REFERENCES | ● GRANT/DENY SELECT/UPDATE | ◐ INSERT/UPDATE/REFERENCES |
| DENY explícito | ○ | ○ | ○ | ● | ○ |
| Row-Level Security | ○ (view + função) | ● `CREATE POLICY` | ○ (views) | ● Security Policy (2016+) | ● VPD / Label Security (EE) |
| Mascaramento dinâmico | ○ (views) | ◐ extensão (`anon`) | ◐ Enterprise | ● Dynamic Data Masking | ● Data Redaction (opção paga) |
| Criptografia do canal | ◐ WireCrypt próprio (sem TLS/certificado) | ● TLS | ● TLS | ● TLS (TDS 8 *strict*) | ● TLS / Native Network Encryption |
| TDE | ◐ API + plugin de terceiro | ○ (só em forks/extensões) | ● tablespace InnoDB + keyring | ● TDE | ● TDE (Advanced Security, pago) |
| Criptografia de coluna | ● ENCRYPT/DECRYPT, RSA, hash | ● pgcrypto | ● AES_ENCRYPT, SHA2 | ● ENCRYPTBYKEY, Always Encrypted | ● DBMS_CRYPTO, TDE de coluna |
| Auditoria nativa | ● System Audit (trace) + triggers | ◐ log + extensão pgAudit | ◐ plugin (Enterprise, ou de terceiros) | ● SQL Server Audit | ● Unified Auditing, FGA |
| Definer / Invoker | ● `SQL SECURITY` | ● `SECURITY DEFINER/INVOKER` | ● `SQL SECURITY` | ● `EXECUTE AS` | ● `AUTHID DEFINER/CURRENT_USER` |
| Privilégio a objetos (procedure/trigger) | ● | ○ | ○ | ◐ (assinatura de módulos) | ◐ (roles em código, *code-based access*) |
| Controle de conexão por banco | ○ (trigger ON CONNECT) | ● `CONNECT` + pg_hba | ● (privilégios por schema/host) | ● LOGIN/USER por banco | ● `CREATE SESSION` |
| Concorrência | ● MVCC (versões no arquivo) | ● MVCC (versões na tabela + VACUUM) | ● MVCC (undo) | ◐ locks; snapshot/RCSI opcionais | ● MVCC (undo) |
| Recuperação após falha | ● imediata, sem redo (careful write) | ● WAL redo | ● redo log InnoDB | ● log de transações | ● redo/undo |
| Backup cifrado e PITR | ◐ gbak/nbackup; cifra por plugin; sem PITR | ● PITR via WAL; cifra externa | ● binlog PITR; cifra Enterprise | ● `BACKUP ... WITH ENCRYPTION`, PITR | ● RMAN cifrado, Flashback, PITR |
| Custo | gratuito, open source | gratuito, open source | gratuito (GPL), Enterprise pago | Express grátis, Standard/Enterprise pagos | Free/XE limitados, EE + opções pagas |

### 11.1 Leitura crítica

1. **Onde o Firebird se destaca.** Autenticação SRP com canal cifrado obrigatório em uma linha de configuração; `SQL SECURITY` e privilégios concedidos a objetos (granularidade rara entre os cinco); funções criptográficas e RSA prontas no SQL, sem extensão; System Audit externo ao banco; MVCC com recuperação imediata após queda, que comprovamos com `kill -9`.
2. **Onde fica atrás.** Política de senha e lockout, RLS e mascaramento nativos, TLS padrão com certificados, TDE pronto, controle de conexão por banco, PITR e DENY explícito. Nesses pontos o SQL Server e o Oracle são os mais completos (o Oracle cobra por várias opções), e o PostgreSQL fica no meio (RLS nativo, mas TDE e auditoria via extensões). O MySQL Community depende do Enterprise para auditoria e mascaramento.
3. **Perfil de uso.** O Firebird cabe bem em aplicações de pequeno e médio porte, embarcadas e ERPs, onde simplicidade e baixo custo pesam. Em ambientes com requisitos regulatórios fortes (LGPD com mascaramento dinâmico, PCI-DSS com TDE e TLS), ele exige **plugins ou controles compensatórios**, como fizemos neste trabalho.
4. **Segurança depende de configuração.** Vários riscos observados (canal sem cifra, Legacy_Auth, usuário sem GRANT conectando, backup em claro) desaparecem com configuração correta, que não é aplicada automaticamente em todos os cenários (o cliente padrão aceita `WireCrypt = Enabled`, e bancos antigos migrados podem manter Legacy_Auth).

---

## 12. Limitações encontradas e alternativas adotadas

| # | Limitação (versão 5.0.4, edição open source) | Evidência | Alternativa técnica adotada e testada |
|---|---|---|---|
| 1 | Sem privilégio CONNECT: qualquer usuário do servidor conecta e lê o catálogo | `02d` | Trigger `ON CONNECT` com lista de permissão + `LOG_CONEXOES` (`06c`) |
| 2 | Sem RLS nativo | design | View + função `DEFINER` + `WITH CHECK OPTION` (`04b`) |
| 3 | `WITH CHECK OPTION` não aceita subconsulta | teste inicial | Filtro encapsulado em função |
| 4 | Sem `GRANT SELECT (coluna)` | design | Views de projeção e mascaramento (`04d`) |
| 5 | Sem TDE pronto (plugin não distribuído) | `05` | Criptografia de coluna AES-256; recomendação de plugin de terceiro ou LUKS |
| 6 | Sem TLS nativo | doc. | WireCrypt `Required` (ChaCha); túnel TLS se houver exigência de certificado |
| 7 | Sem política de senha e lockout | `02c`, `08d` | Win_Sspi/AD, validação na aplicação, fail2ban; o servidor atrasa 8 s após 4 falhas |
| 8 | Falha de senha e conexão recusada não vão para o trace | `06e` | Transação autônoma no ON CONNECT + monitoramento de rede |
| 9 | REVOKE não afeta sessões abertas | `08c` | Encerrar sessões via `MON$ATTACHMENTS` |
| 10 | Backup `.fbk` sem criptografia; restaurável por terceiros | `10` | Cifrar (AES-256 + PBKDF2), hash, permissões, cofre, teste de restauração |
| 11 | Sem PITR | doc. | nbackup incremental + replicação assíncrona |
| 12 | Triggers são INVOKER por padrão e falham por falta de USAGE em sequence | `02b` (1ª execução) | `GRANT USAGE ... TO TRIGGER` ou trigger `SQL SECURITY DEFINER` |

---

## 13. Recomendações de endurecimento (checklist)

- [ ] `AuthServer = Srp256` (remover `Legacy_Auth` e, se possível, `Srp`)
- [ ] `WireCrypt = Required` no servidor e `WireCrypt = Required` nos clientes
- [ ] Trocar a senha do SYSDBA; não usá-lo na aplicação; criar um usuário dono do banco
- [ ] `RemoteAccess = false` para `security5.fdb` (já é o padrão no `databases.conf`)
- [ ] Firewall: porta 3050 apenas para os servidores de aplicação; se exposta, túnel TLS ou VPN
- [ ] Roles por função de negócio; DEFAULT só para as não sensíveis; privilégios de sistema em vez de SYSDBA
- [ ] Dados sensíveis acessíveis só por views e rotinas; inventário periódico de rotinas `DEFINER`
- [ ] Trigger `ON CONNECT` com lista de permissão (ou banco de segurança dedicado)
- [ ] `AuditTraceConfigFile` ligado, com log rotacionado e enviado a um SIEM
- [ ] `UdfAccess = None`; restringir `ExternalFileAccess` e `UdrEngine`
- [ ] Criptografia de colunas críticas e TDE via plugin ou volume cifrado
- [ ] Backups cifrados, com hash, permissões restritas, cópia externa e restauração testada
- [ ] Encerrar as sessões de usuários desligados ou revogados (`MON$ATTACHMENTS`)
- [ ] Aplicações com parâmetros em todo SQL; conta da aplicação com menor privilégio

---

## 14. Conclusão

O Firebird 5.0 oferece um conjunto consistente de mecanismos de segurança: autenticação SRP que nunca expõe a senha, criptografia obrigatória do canal, roles com ativação automática e privilégios de sistema, privilégios de coluna para escrita, rotinas com `SQL SECURITY DEFINER/INVOKER`, funções criptográficas e de assinatura no próprio SQL, auditoria de sistema fora do banco e um modelo transacional MVCC que se recuperou instantaneamente de uma queda forçada.

As demonstrações mostraram também que parte da proteção esperada em um SGBD corporativo **não vem pronta**: RLS, mascaramento, TDE, política de senha, controle de conexão por banco e registro de falhas de login exigem alternativas, que o grupo implementou e validou. Três comportamentos só apareceram nos testes e merecem atenção de quem administra Firebird: o **REVOKE não atinge sessões abertas**, **não existe privilégio CONNECT** e **falhas de autenticação não aparecem no trace**.

Comparado aos demais SGBDs, o Firebird se posiciona como uma solução gratuita, leve e segura **quando bem configurada**, adequada a sistemas de pequeno e médio porte. Para requisitos regulatórios rígidos, ele demanda plugins comerciais ou controles compensatórios, enquanto SQL Server e Oracle trazem esses recursos nativos (em geral pagos) e o PostgreSQL ocupa uma posição intermediária.

---

## 15. Referências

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

---

## Anexo A. Índice de scripts

| Arquivo | Executar como | Conteúdo |
|---|---|---|
| `ambiente/docker-compose.yml` | — | Servidor Firebird 5 endurecido + cliente Python |
| `ambiente/config/fbaudit.conf` | — | Configuração da auditoria de sistema |
| `scripts/01_schema_portal_b2b.sql` | SYSDBA | Banco Portal B2B, domínios, dados, trigger |
| `scripts/02_demo1_usuarios_privilegios.sql` | SYSDBA | CREATE, ALTER e DROP USER, roles, GRANT |
| `scripts/02b_demo1_teste_bruno.sql` | BRUNO_VENDAS | Operações permitidas |
| `scripts/03_demo2_controle_acesso.sql` | BRUNO_VENDAS | Operações negadas |
| `scripts/04_demo3_rls_setup.sql` | SYSDBA | RLS alternativo e mascaramento |
| `scripts/04b_demo3_rls_cliente.sql` | CLI_ALFA / CLI_BETA | Teste de RLS |
| `scripts/04d_demo3_mascaramento.sql` | CARLOS_ANALISTA | Teste de mascaramento |
| `scripts/05_demo4_criptografia.sql` | SYSDBA | WireCrypt, TDE, AES, hash e RSA |
| `scripts/05b_demo4_cripto_teste.sql` | ANA / BRUNO | Acesso à função de decifragem |
| `scripts/05d_demo4_captura_rede.sh` | shell | Sniffing com e sem WireCrypt |
| `scripts/06_demo5_auditoria_setup.sql` | SYSDBA | Triggers de auditoria, ON CONNECT e DDL |
| `scripts/06b_demo5_acoes_ana.sql` | ANA_GERENTE | Ações auditadas |
| `scripts/06d_demo5_consulta_auditoria.sql` | DIANA (`-role R_AUDITOR`) | Consulta de auditoria e MON$ |
| `scripts/07_demo6_procedures_setup.sql` | SYSDBA | DEFINER, INVOKER, procedure vulnerável e segura |
| `scripts/07b_demo6_procedures_teste.sql` | BRUNO_VENDAS | Execução e SQL Injection |
| `scripts/08_demo7_revogacao.sql` | SYSDBA | REVOKE |
| `scripts/08b_demo7_pos_revogacao.sql` | BRUNO_VENDAS | Comportamento após o REVOKE |
| `scripts/09_demo8_transacoes.sql` | SYSDBA | Atomicidade, savepoint, consistência e durabilidade |
| `scripts/09c_demo8_queda_servidor.sh` | shell | kill -9 durante a transação |
| `scripts/10_backup_seguro.sh` | shell | gbak, nbackup, cifra e restauração |
| `scripts/python/sql_injection_demo.py` | cliente | SQL Injection na aplicação |
| `scripts/python/revogacao_sessao_ativa.py` | cliente | REVOKE x sessão aberta; cascata |
| `scripts/python/forca_bruta.py` | cliente | Ataque de dicionário |
| `scripts/python/concorrencia_isolamento.py` | cliente | MVCC e isolamento |
| `scripts/run_all.sh` | shell | Executa tudo e salva as evidências |

## Anexo B. Índice de evidências

- `evidencias/saidas/*.txt`: saída bruta de cada execução (comandos ecoados + resultados + erros).
- `evidencias/saidas/06e_demo5_trace_audit_log.txt`: arquivo de System Audit completo.
- `evidencias/prints/*.png`: 29 prints gerados dessas saídas por `ferramentas/gerar_prints.py`.

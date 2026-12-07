# Roteiro de Apresentação: Grupo 5, Firebird 5.0

**Duração-alvo:** 40 minutos de apresentação + 10 minutos de perguntas
**Arquivo de slides:** `slides/Grupo5_Firebird_Seguranca.pptx` (37 slides; as falas também estão nas *notas do apresentador* de cada slide)
**Formato:** slides + demonstração ao vivo (com plano B em prints)

> Substitua "Integrante 1…5" pelos nomes. A divisão equilibra o tempo (cerca de 8 min por pessoa) e entrega a cada um um bloco coeso.

---

## 1. Divisão de papéis e tempos

| Bloco | Slides | Responsável | Tempo | Conteúdo |
|---|---|---|---|---|
| Abertura e ambiente | 1–4 | Integrante 1 | 6 min | Apresentação, agenda, Portal B2B, arquitetura de camadas |
| A. Autenticação | 5–7 | Integrante 1 | 4 min | SRP, plugins, usuários, senhas, Demo 1 (força bruta, intruso) |
| B. Autorização | 8–11 | Integrante 2 | 6 min | Privilégios, roles, Demos 1 e 2 |
| C. Linhas e colunas | 12–14 | Integrante 2 | 4 min | RLS alternativo, Demo 3 |
| D. Criptografia | 15–18 | Integrante 3 | 7 min | WireCrypt, TDE, AES, RSA, Demo 4 (sniffing) |
| E. Auditoria | 19–21 | Integrante 3 | 4 min | Trace, MON$, triggers, Demo 5 |
| F. Procedures | 22–25 | Integrante 4 | 5 min | DEFINER/INVOKER, Demo 6 (SQL Injection) |
| Revogação | 26–28 | Integrante 4 | 3 min | Demo 7 e o achado das sessões abertas |
| G. Transações e backup | 29–32 | Integrante 5 | 5 min | ACID, MVCC, queda do servidor, backup |
| Comparativo e conclusão | 33–37 | Integrante 5 | 5 min | Tabela comparativa, forças e limites, conclusão |
| **Total** | | | **~49 min (versão completa). Para 40 min, veja §5** | |

**Para uma versão de 20 minutos:** pule os slides 4, 11, 16, 20, 25, 28 e 30, e faça só as demos 2, 3, 6 e 7 (as quatro obrigatórias: usuários e privilégios, controle de acesso, segurança avançada e revogação).

---

## 2. Preparação (antes da aula)

### 2.1 Checklist técnico (30 min antes)

```bash
cd firebird-trabalhosec/ambiente
docker compose up -d                 # sobe o Firebird 5
docker compose build cliente         # só na 1ª vez (cliente Python)
docker pull nicolaka/netshoot        # só na 1ª vez (sniffing)
cd ..
./scripts/run_all.sh                 # recria o banco e executa TODAS as demos (~1 min)
```

- [ ] `run_all.sh` terminou com "Concluído" e as saídas estão em `evidencias/saidas/`
- [ ] Terminal com fonte grande (mínimo 18 pt), tema escuro, janela maximizada
- [ ] Slides abertos em modo apresentador (notas visíveis)
- [ ] Pasta `evidencias/prints/` aberta (plano B)
- [ ] Sem notificações na tela; Wi-Fi não é necessário (tudo é local)

### 2.2 Atalhos de demo ao vivo

Crie um alias para encurtar os comandos:

```bash
alias fbsql='docker exec -it fb5-sec /opt/firebird/bin/isql -q localhost:/var/lib/firebird/data/portal_b2b.fdb'
# exemplo: fbsql -user BRUNO_VENDAS -password 'Bruno#Vendas2026'
```

| Demo | Comando ao vivo (opção rápida: rodar o script) |
|---|---|
| 1 | `docker exec fb5-sec /opt/firebird/bin/isql -q -user BRUNO_VENDAS -password 'Bruno#Vendas2026' localhost:/var/lib/firebird/data/portal_b2b.fdb -i /scripts/02b_demo1_teste_bruno.sql` |
| 2 | o mesmo, com `-i /scripts/03_demo2_controle_acesso.sql` |
| 3 | `-user CLI_ALFA -password 'Alfa#Portal2026' ... -i /scripts/04b_demo3_rls_cliente.sql`, depois CLI_BETA |
| 4 | `bash scripts/05d_demo4_captura_rede.sh` (~30 s) |
| 5 | `-user DIANA_AUDITORA -password 'Diana#Audit2026' -role R_AUDITOR ... -i /scripts/06d_demo5_consulta_auditoria.sql` |
| 6 | `-user BRUNO_VENDAS ... -i /scripts/07b_demo6_procedures_teste.sql` |
| 7 | `(cd ambiente && docker compose run --rm cliente /scripts/python/revogacao_sessao_ativa.py)` |
| 8 | `bash scripts/09c_demo8_queda_servidor.sh` (~15 s) |

> ⚠️ Rodar demos isoladas fora da ordem altera o estado do banco. Para voltar ao estado inicial, rode `./scripts/run_all.sh` de novo.

**Interativo (mais impactante, recomendado para as Demos 2, 3 e 7):** abra `fbsql -user BRUNO_VENDAS -password 'Bruno#Vendas2026'` e digite 2 ou 3 comandos ao vivo, por exemplo `DELETE FROM PEDIDOS WHERE ID = 1;`.

### 2.3 Plano B

Se o Docker falhar, apresente com os prints dos slides (são saídas reais) e diga: *"Esta é a saída real da execução que fizemos; os scripts estão na pasta para reprodução."* Não tente consertar ao vivo por mais de 30 segundos.

---

## 3. Roteiro detalhado (fala por slide)

### Integrante 1: Abertura, ambiente e autenticação (~10 min)

**Slide 1: Capa (40 s)**
> "Boa noite. Somos o Grupo 5 e pesquisamos a segurança do **Firebird 5.0**. Tudo o que vamos mostrar foi executado de verdade, em um servidor Firebird 5.0.4 rodando em Docker sobre o banco Portal B2B. Os prints que vocês vão ver são recortes das saídas reais, e todos os scripts estão no material entregue."

**Slide 2: Agenda (40 s)**
> "Seguimos os sete tópicos do enunciado, de A a G. Em cada um: o conceito, como o Firebird implementa e uma demonstração. Fechamos com a comparação com PostgreSQL, MySQL, SQL Server e Oracle e com as limitações que encontramos."

**Slide 3: Ambiente e Portal B2B (1 min 30 s)**
> "O Portal B2B liga supermercados a fornecedores. Em vermelho estão as tabelas com dados sensíveis: CPF dos contatos, conta bancária e o custo dos produtos, que revela a margem do fornecedor. O servidor foi endurecido em três linhas de configuração: só SRP-256, canal criptografado obrigatório e auditoria ligada. E criamos personagens: Ana, gerente; Bruno, vendedor; Carlos, analista de BI; dois clientes do portal; Diana, auditora; e um intruso."

**Slide 4: Camadas (1 min 30 s)**
> "Uma conexão passa por seis camadas: o canal é cifrado; a autenticação usa SRP, em que a senha nunca trafega; triggers de conexão rodam; os privilégios são aplicados; as rotinas executam com DEFINER ou INVOKER; e tudo é registrado. Vamos demonstrar cada camada."

**Slide 5: Divisor A (10 s)**

**Slide 6: Autenticação (2 min)**
> "O Firebird usa plugins de autenticação. O Srp256 é o padrão: cliente e servidor provam que conhecem a senha sem enviá-la, e o servidor guarda só um verificador. Legacy_Auth, do Firebird 2, usa DES e deve ficar desligado. Usuários são criados com SQL padrão (CREATE, ALTER e DROP USER) e ficam no security5.fdb, valendo para todos os bancos do servidor. **Ponto crítico:** não há política de senha nem bloqueio de conta. O que existe é um atraso anti força bruta, que nós medimos."

**Slide 7: Demo 1a (2 min)** · *ao vivo opcional: `python3 forca_bruta.py`*
> "À esquerda, os sete usuários, com atributos e uma conta inativa. À direita, um ataque de dicionário em Python: na quarta senha errada o servidor demorou **8 segundos** para responder. E a mensagem de erro é a mesma para usuário inexistente e senha errada, o que impede descobrir quais usuários existem. Embaixo, um achado: o INTRUSO, **sem nenhum GRANT**, conecta no banco e lê o catálogo do sistema. O Firebird não tem privilégio CONNECT. Vamos corrigir isso na auditoria."

### Integrante 2: Autorização, objetos e linhas (~10 min)

**Slide 8: Divisor B (10 s)**

**Slide 9: Privilégios (2 min)**
> "Os privilégios cobrem dados, execução, uso de objetos como sequences, DDL e, desde o Firebird 4, privilégios de sistema dados a roles. Por exemplo, a auditora recebe MONITOR_ANY_ATTACHMENT sem precisar ser SYSDBA. Privilégio por coluna existe para UPDATE e REFERENCES. Usamos GRANT DEFAULT para ativar a role no login. E algo típico do Firebird: dar privilégio a um **objeto**, como o trigger que usa a sequence."

**Slide 10: Demos 1 e 2 (2 min 30 s)** · *ao vivo: Bruno executa `DELETE FROM PEDIDOS WHERE ID=1;` e `UPDATE PEDIDOS SET VALOR_TOTAL=1 WHERE ID=1;`*
> "Conectado como Bruno. Ele lê o catálogo pela view, sem a coluna CUSTO; cria pedidos; altera o status. Agora o que ele **não** pode: apagar pedido, alterar o valor (o privilégio é só na coluna STATUS), ler produtos, dados bancários e CPFs. Todas as tentativas retornam SQLSTATE 28000 e o usuário efetivo."

**Slide 11: Demo 2 continuação (1 min 30 s)**
> "Tentativas de escalada: criar e apagar tabelas, conceder privilégio a si mesmo, ativar a role de gerente e criar usuários. Tudo bloqueado."

**Slide 12: Divisor C (10 s)**

**Slide 13: RLS alternativo (2 min)**
> "O Firebird não tem Row-Level Security nativo. Construímos: uma função DEFINER que descobre a empresa do usuário logado, uma view filtrada por ela com WITH CHECK OPTION e GRANT apenas na view. No caminho encontramos uma limitação: o Firebird não aceita subconsulta em view WITH CHECK OPTION, e por isso usamos a função. E evitamos uma armadilha: guardar a empresa em variável de sessão seria inseguro, porque o próprio usuário consegue alterá-la."

**Slide 14: Demo 3 (2 min 30 s)** · *ao vivo: rodar o script como CLI_ALFA e depois CLI_BETA*
> "O mesmo SELECT: Alfa vê os pedidos 1, 2 e 5; Beta vê 3 e 4. Quando o Alfa tenta criar pedido em nome da Beta, o CHECK OPTION barra. Embaixo: o analista vê CPF e e-mail mascarados e só totais."

### Integrante 3: Criptografia e auditoria (~11 min)

**Slide 15: Divisor D (10 s)**

**Slide 16: Panorama de criptografia (2 min)**
> "Quatro níveis. Canal: criptografia própria do Firebird, ChaCha, com a chave derivada do SRP. **Não é TLS**; se a empresa exige certificado, usa-se túnel. Arquivo: a infraestrutura de TDE existe, mas o plugin não vem na distribuição. Colunas: funções AES, ChaCha20, SHA-256. Integridade: assinatura RSA direto no SQL."

**Slide 17: Demo 4a, sniffing (2 min)** · *ao vivo: `bash scripts/05d_demo4_captura_rede.sh`*
> "Subimos dois servidores, um sem e outro com criptografia de canal, e capturamos os pacotes com tcpdump. Sem criptografia, o CPF, o cartão e o próprio SELECT aparecem em texto claro. Com Required, só bytes ilegíveis. Embaixo, a confirmação ChaCha64 na sessão e o erro ao tentar ativar TDE sem plugin."

**Slide 18: Demo 4b, AES e RSA (2 min 30 s)**
> "A conta bancária é cifrada com AES-256 e IV aleatório, e a chave vem da aplicação, não do banco. Na tabela fica só lixo; com a chave certa, o número volta; com a errada, sai lixo. O hash SHA-256 permite busca sem decifrar. À direita, cada pedido é assinado com RSA; alteramos o valor de um pedido direto na tabela e a verificação virou FALSE: adulteração detectada. O Bruno, sem a role financeira, não executa a função."

**Slide 19: Divisor E (10 s)**

**Slide 20: Camadas de auditoria (2 min)**
> "Três camadas: a auditoria de sistema, em arquivo, que o usuário não desliga por SQL; as tabelas MON$, em tempo real; e triggers que guardam valor antigo e novo, DDL e conexões. Achado: senha errada **não aparece** no trace. Por isso gravamos cada conexão numa transação autônoma, que persiste mesmo quando a conexão é recusada."

**Slide 21: Demo 5 (2 min 30 s)** · *ao vivo: script como DIANA com `-role R_AUDITOR`*
> "A auditora vê o reajuste de preço, o desconto suspeito de 1500 para 900, a exclusão, quem fez, de qual IP e quando. Vê o INTRUSO bloqueado. A gerente tentou apagar ou forjar o log e foi impedida. E no arquivo de trace estão os erros de permissão do Bruno."

### Integrante 4: Procedures, SQL Injection e revogação (~8 min)

**Slide 22: Divisor F (10 s)**

**Slide 23: SQL SECURITY (2 min)**
> "INVOKER executa com os privilégios de quem chama; DEFINER, com os do dono. DEFINER é ótimo para acesso controlado, mas, se a rotina monta SQL por concatenação, o atacante executa código com os privilégios do dono."

**Slide 24: Demo 6 (2 min 30 s)** · *ao vivo: script 07b como Bruno*
> "O Bruno não pode alterar produtos diretamente. Pela procedure DEFINER, reajusta 5%, mas 50% é barrado pela regra. A INVOKER falha. À direita, a procedure vulnerável: com UNION, o Bruno lê o **custo sigiloso** e os **CPFs**, que ele não tem permissão de ver, porque o código injetado rodou como SYSDBA. A versão parametrizada trata a mesma entrada como dado."

**Slide 25: Injeção na aplicação (1 min 30 s)**
> "Mesmo teste na aplicação Python. Concatenação: vazam pedidos de todos os clientes. Mas o ataque contra CONTATOS falhou, porque a conta da aplicação não tem acesso ali: menor privilégio limita o estrago. Com parâmetros, nada passa."

**Slide 26: Divisor Revogação (10 s)**

**Slide 27: Demo 7 (2 min)** · *ao vivo: SYSDBA roda o script 08; depois Bruno roda o 08b*
> "Revogamos INSERT e UPDATE do vendedor, a execução da procedure vulnerável e a role financeira da Ana. Antes e depois no dicionário. Em nova conexão, o Bruno ainda lê, mas não insere, não altera status e não executa a procedure vulnerável."

**Slide 28: Achado do REVOKE (1 min 30 s)**
> "Testamos com duas conexões ao mesmo tempo: a sessão que **já estava aberta** continuou lendo depois do REVOKE. O privilégio fica em cache na conexão. Em um incidente, é preciso derrubar a sessão pelo MON$ATTACHMENTS, como mostramos. E a revogação em cascata funciona: quem recebeu da Ana também perdeu."

### Integrante 5: Transações, backup, comparativo e conclusão (~10 min)

**Slide 29: Divisor G (10 s)**

**Slide 30: ACID e MVCC (2 min)**
> "O Firebird usa versões de registro desde o InterBase. Leitor não bloqueia escritor. No teste: em SNAPSHOT, B continua vendo 900 após o commit de A; em READ COMMITTED não há leitura suja; duas pessoas alterando o mesmo pedido geram conflito, sem atualização perdida."

**Slide 31: Queda do servidor (2 min)** · *ao vivo: `bash scripts/09c_demo8_queda_servidor.sh`*
> "Inserimos mil pedidos e zeramos um estoque **sem commit** e matamos o servidor com kill -9, como numa queda de energia. Ao voltar: nada da transação ficou, e a validação física deu zero erros, sem etapa de recuperação. À direita: um bloco em que o segundo item viola o estoque não grava nada."

**Slide 32: Backup (2 min)**
> "gbak para backup lógico online e nbackup para incremental. O risco: o arquivo .fbk não é cifrado; com um simples 'strings' lemos nomes, e-mails e CPFs. Quem tem o arquivo restaura em outro servidor como SYSDBA. A conta bancária, que ciframos, não aparece. Proteção: AES-256, hash, permissão restrita, senha em cofre e restauração testada."

**Slide 33: Divisor Comparativo (10 s)**

**Slide 34: Tabela comparativa (3 min)**
> "O Firebird é forte em autenticação SRP, DEFINER/INVOKER, funções criptográficas nativas, auditoria de sistema e MVCC. Fica atrás em política de senha, RLS, TLS padrão, TDE pronto e PITR. Nesses pontos SQL Server e Oracle são os mais completos, mas pagos; o PostgreSQL fica no meio, com RLS nativo e o resto por extensões; o MySQL Community depende do Enterprise para auditoria."

**Slide 35: Forças e limites (1 min 30 s)**
> "Para cada limitação apresentamos uma alternativa **testada**. E três achados não aparecem na leitura da documentação, só testando: REVOKE em sessão aberta, ausência de CONNECT e falha de login fora do trace."

**Slide 36: Conclusão (1 min)**
> "O Firebird 5 é seguro **quando configurado**: Srp256, WireCrypt obrigatório, roles com menor privilégio, dados sensíveis só por views e rotinas, auditoria ligada e backup cifrado. Segurança é configuração e processo, não apenas o produto. Obrigado, estamos abertos a perguntas."

**Slide 37: Referências (mostrar durante as perguntas)**

---

## 4. Perguntas prováveis e respostas preparadas

| Pergunta | Resposta curta |
|---|---|
| O Firebird suporta TLS/SSL? | Não no protocolo nativo. Ele tem criptografia própria (WireCrypt, ChaCha/ARC4) com a chave derivada do SRP, que demonstramos com sniffing. Para TLS com certificados, usa-se túnel (stunnel, VPN). |
| Por que não usaram TDE? | O comando existe (`ALTER DATABASE ENCRYPT`), mas a distribuição não traz o plugin; mostramos o erro. A alternativa foi cifrar colunas com AES-256, o que também protege o backup. Em produção: plugin comercial ou disco cifrado. |
| Qual a diferença entre DEFINER e INVOKER? | INVOKER usa os privilégios de quem chama, e DEFINER, os do dono. DEFINER permite acesso controlado, mas é perigoso com SQL dinâmico concatenado (Demo 6). |
| Como vocês fizeram RLS sem RLS? | Função DEFINER que lê CURRENT_USER + view filtrada com WITH CHECK OPTION + GRANT só na view. |
| O SYSDBA consegue burlar tudo? | Sim, como qualquer superusuário. Por isso: não usar SYSDBA na aplicação, privilégios de sistema granulares para tarefas administrativas, auditoria de sistema em arquivo (fora do banco) e envio do log para um SIEM. |
| O REVOKE é imediato? | Para novas conexões, sim. Sessões abertas mantêm o privilégio (achado da Demo 7). É preciso encerrá-las via `MON$ATTACHMENTS`. |
| Como detectar força bruta se não vai para o log? | O servidor atrasa 8 s após 4 falhas. Para detectar, monitore conexões na porta 3050 (firewall, fail2ban); para usuários válidos não autorizados, o trigger ON CONNECT grava em LOG_CONEXOES. |
| Por que o Firebird não precisa de log de transação? | Ele usa *careful write* e guarda as versões no próprio arquivo; uma transação não confirmada simplesmente fica "morta" e é ignorada. Demonstramos com kill -9 e validação sem erros. |
| Qual SGBD é o mais seguro? | Depende do requisito. Em recursos nativos, Oracle e SQL Server são os mais completos (pagos). Entre os gratuitos, o PostgreSQL tem RLS nativo. O Firebird cobre o essencial com baixo custo e exige alternativas para requisitos regulatórios. |
| Vocês usaram o banco do Portal B2B fornecido? | Criamos um modelo equivalente (empresas, contatos, produtos, pedidos, dados bancários). A troca é só no script 01. |

---

## 5. Dicas de apresentação

- **Mostre o erro e explique o porquê.** O valor da demo está na explicação técnica do resultado, não só no "deu erro".
- **Fale o achado com convicção:** "testamos e o Firebird se comportou assim". Isso pontua em *capacidade crítica*.
- **Para cortar para 40 min:** reduza os slides 4, 16 e 20 para 1 min cada e faça ao vivo só as Demos 2, 3, 4 e 7 (as demais pelos prints).
- **Transições:** cada integrante termina anunciando o próximo tópico ("…e para ver quem fez o quê, o Integrante 3 mostra a auditoria").
- **Fonte do terminal:** grande. Se o projetor for ruim, use os prints, que já têm cores e alto contraste.

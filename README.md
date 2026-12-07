# Segurança Avançada em SGBDs: Grupo 5, Firebird 5.0

Trabalho de **Tópicos de Bancos de Dados**: análise dos mecanismos de segurança do Firebird, com 8 demonstrações práticas executadas no banco **Portal B2B**.

**SGBD:** Firebird 5.0.4.1812 (edição open source, SuperServer), via imagem Docker oficial `firebirdsql/firebird:5`.

## Entregáveis

| Entregável | Arquivo |
|---|---|
| Relatório técnico | `docs/RELATORIO_TECNICO.docx` · `.pdf` · `.md` |
| Apresentação (PowerPoint) | `slides/Grupo5_Firebird_Seguranca.pptx` (notas do apresentador em cada slide) · `.pdf` |
| Roteiro de apresentação | `docs/ROTEIRO_APRESENTACAO.docx` · `.pdf` · `.md` |
| Scripts | `scripts/` (SQL, shell e Python) + `ambiente/` (Docker) |
| Referências | `docs/REFERENCIAS.md` (também na seção 15 do relatório) |
| Evidências | `evidencias/saidas/` (saídas reais) e `evidencias/prints/` (29 prints) |

## Estrutura

```
firebird-trabalhosec/
├── README.md
├── ambiente/
│   ├── docker-compose.yml       # Firebird 5 endurecido (Srp256, WireCrypt Required, audit)
│   ├── config/fbaudit.conf      # auditoria de sistema (trace)
│   └── cliente-python/          # imagem com firebird-driver para as demos em Python
├── scripts/
│   ├── 01_schema_portal_b2b.sql
│   ├── 02…10_demo*.sql / *.sh   # uma pasta de demos por tópico (veja o Anexo A do relatório)
│   ├── python/                  # SQL Injection, revogação x sessão, força bruta, concorrência
│   └── run_all.sh               # executa TUDO e grava as evidências
├── evidencias/
│   ├── saidas/                  # saída bruta de cada demo (.txt)
│   └── prints/                  # PNGs gerados das saídas
├── docs/                        # relatório, roteiro, referências
├── slides/                      # PowerPoint + PDF
└── ferramentas/                 # geradores dos prints, slides e .docx
```

## Como reproduzir

Pré-requisitos: Docker com Compose, bash, openssl (para a demo de backup).

```bash
cd ambiente
docker compose up -d               # sobe o Firebird 5 na porta 3055 do host
docker compose build cliente       # cliente Python (1ª vez)
docker pull nicolaka/netshoot      # tcpdump para a demo de sniffing (1ª vez)
cd ..
./scripts/run_all.sh               # recria o banco e executa as 8 demos (~1 min)
python3 ferramentas/gerar_prints.py   # (opcional) regenera os prints a partir das saídas
```

Conectar manualmente:

```bash
docker exec -it fb5-sec /opt/firebird/bin/isql -user BRUNO_VENDAS -password 'Bruno#Vendas2026' \
   localhost:/var/lib/firebird/data/portal_b2b.fdb
```

Ou, de fora do contêiner, com qualquer cliente Firebird em `localhost/3055:/var/lib/firebird/data/portal_b2b.fdb`.

## Usuários do laboratório

| Usuário | Senha | Role |
|---|---|---|
| SYSDBA | masterkey | administrador |
| ANA_GERENTE | Ana#Gerente2026 | R_GERENTE, R_FINANCEIRO |
| BRUNO_VENDAS | Bruno#Vendas2026 | R_VENDEDOR |
| CARLOS_ANALISTA | Carlos#Bi2026 | R_ANALISTA |
| CLI_ALFA / CLI_BETA | Alfa#Portal2026 / Beta#Portal2026 | R_PORTAL_CLIENTE |
| DIANA_AUDITORA | Diana#Audit2026 | R_AUDITOR (conectar com `-role R_AUDITOR`) |
| INTRUSO | Intruso#2026 | nenhuma |

> Senhas e chaves são **apenas de laboratório**.

## Principais achados

1. Não há privilégio CONNECT: qualquer usuário do servidor conecta em qualquer banco e lê o catálogo. Mitigado com um trigger `ON CONNECT`.
2. O `REVOKE` não afeta sessões já abertas. Mitigado encerrando as sessões via `MON$ATTACHMENTS`.
3. Senha errada não aparece no log de trace. O servidor atrasa 8 s após 4 falhas, mas não bloqueia a conta.
4. Não há RLS nativo, TDE pronto nem TLS. As alternativas foram implementadas e testadas.
5. Sem WireCrypt, CPF e SQL trafegam em claro (demonstrado com tcpdump).
6. O backup `.fbk` é legível. Mitigado cifrando com AES-256 + hash + permissões.

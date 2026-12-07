"""
Gera os "prints" (capturas em PNG estilo terminal) a partir das SAÍDAS REAIS
salvas em evidencias/saidas/*.txt pelo scripts/run_all.sh.
Nenhum resultado é digitado à mão: cada imagem é um recorte do arquivo de saída.

Uso:  python3 ferramentas/gerar_prints.py
"""
import re
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

RAIZ = Path(__file__).resolve().parent.parent
SAIDAS = RAIZ / "evidencias" / "saidas"
PRINTS = RAIZ / "evidencias" / "prints"
PRINTS.mkdir(parents=True, exist_ok=True)

FONTE = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"
FONTE_B = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf"
TAM = 17
f_norm = ImageFont.truetype(FONTE, TAM)
f_bold = ImageFont.truetype(FONTE_B, TAM)
f_tit = ImageFont.truetype(FONTE_B, 15)

BG, BAR = (24, 26, 33), (44, 47, 58)
COR = {
    "erro": (255, 107, 107), "ok": (120, 220, 140), "sql": (130, 200, 255),
    "coment": (140, 146, 160), "tab": (230, 232, 238), "sep": (90, 96, 110),
    "alerta": (255, 200, 87), "normal": (214, 218, 226),
}

PAL_ERRO = re.compile(r"Statement failed|no permission|NEGADO|VAZOU|exception \d|\bE_[A-Z]{4,}[A-Z_]*\b|-Effective user|"
                      r"validation error|violates|violation|deadlock|update conflicts|Malformed|BLOQUEADO|failed to load|"
                      r"connection shutdown|Acesso negado|Your user name", re.I)
PAL_OK = re.compile(r"\bOK\b|SUCESSO|PERMITIDO|<true>|concluída|Nada legível|sem erros|0 errors|decifrado|nível \d ok", re.I)
SQL_INI = re.compile(r"^\s*(SELECT|INSERT|UPDATE|DELETE|GRANT|REVOKE|CREATE|ALTER|DROP|EXECUTE|SET|COMMIT|ROLLBACK|SAVEPOINT|FROM|WHERE|VALUES|AND|CAST|RETURNING|BEGIN|END|DECLARE|IF|KEY|IV|SIGNATURE|HEX_ENCODE|RSA_VERIFY_HASH|CRYPT_HASH|SUBSTRING|LEFT|LIST|GROUP)\b")


def compacta_tabelas(linhas):
    """isql preenche colunas até o tamanho declarado (ex.: VARCHAR(63)); encolhe para caber no print."""
    out, i = [], 0
    while i < len(linhas):
        l = linhas[i]
        if re.fullmatch(r"(=+ )*=+ ?", l.rstrip() + " ") and i > 0 and "=" in l and set(l.strip()) <= {"=", " "}:
            spans, pos = [], 0
            for m in re.finditer(r"=+", l):
                spans.append((m.start(), m.end()))
            cab = out.pop() if out else ""
            bloco = [cab]
            j = i + 1
            while j < len(linhas) and linhas[j].strip() and not linhas[j].startswith(("Statement", "--", "SELECT")):
                bloco.append(linhas[j]); j += 1
            larg = [0] * len(spans)
            cel = []
            for r in bloco:
                c = []
                for k, (a, b) in enumerate(spans):
                    fim = spans[k + 1][0] if k + 1 < len(spans) else max(len(r), b)
                    c.append(r[a:fim].strip())
                cel.append(c)
                larg = [max(x, len(y)) for x, y in zip(larg, c)]
            larg = [max(x, 2) for x in larg]
            out.append("  ".join(v.ljust(w) for v, w in zip(cel[0], larg)).rstrip())
            out.append("  ".join("=" * w for w in larg))
            for c in cel[1:]:
                out.append("  ".join(v.ljust(w) for v, w in zip(c, larg)).rstrip())
            i = j
            continue
        out.append(l.rstrip())
        i += 1
    return out


def le(arquivo):
    txt = (SAIDAS / arquivo).read_text(encoding="utf-8", errors="replace").splitlines()
    txt = [l for l in txt if not l.startswith(("-- =====", "-- Saída real", "-- Firebird LI"))]
    txt = [l.expandtabs(4) for l in txt]
    txt = compacta_tabelas(txt)
    # remove linhas em branco repetidas
    res = []
    for l in txt:
        if not l.strip() and (not res or not res[-1].strip()):
            continue
        res.append(l)
    return res


def recorte(arquivo, inicio=None, fim=None, max_linhas=40, pular=()):
    linhas = le(arquivo)
    a = 0
    if inicio:
        a = next(i for i, l in enumerate(linhas) if inicio in l)
    b = len(linhas)
    if fim:
        b = next((i for i, l in enumerate(linhas) if i > a and fim in l), len(linhas))
    sel = [l for l in linhas[a:b] if not any(p in l for p in pular)]
    while sel and not sel[-1].strip():
        sel.pop()
    return sel[:max_linhas]


def cor_da_linha(l):
    s = l.strip()
    if s.startswith("--") or s.startswith("/*") or s.startswith("*"):
        if PAL_ERRO.search(s) and "NEGADO" in s:
            return COR["alerta"], f_bold
        return COR["coment"], f_norm
    if SQL_INI.match(l):
        return COR["sql"], f_norm
    if PAL_ERRO.search(s):
        return COR["erro"], f_bold
    if re.fullmatch(r"[= ]+", s or "x"):
        return COR["sep"], f_norm
    if PAL_OK.search(s):
        return COR["ok"], f_bold
    return COR["normal"], f_norm


def desenha(nome, titulo, linhas, largura_min=1100):
    linhas = [l[:140] for l in linhas]
    cw = f_norm.getbbox("M")[2]
    lh = TAM + 7
    w = max(largura_min, max((len(l) for l in linhas), default=40) * cw + 60)
    h = 46 + len(linhas) * lh + 30
    img = Image.new("RGB", (w, h), BG)
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, w, 36], fill=BAR)
    for k, c in enumerate([(255, 95, 86), (255, 189, 46), (39, 201, 63)]):
        d.ellipse([16 + k * 24, 11, 30 + k * 24, 25], fill=c)
    d.text((100, 9), titulo, font=f_tit, fill=(200, 204, 214))
    y = 50
    for l in linhas:
        cor, fnt = cor_da_linha(l)
        d.text((24, y), l, font=fnt, fill=cor)
        y += lh
    img.save(PRINTS / nome, optimize=True)
    print("print gerado:", PRINTS / nome, f"({w}x{h})")


DB = "portal_b2b.fdb"
P = [
    ("01_usuarios_sec_users.png", f"isql — SYSDBA@{DB}  |  DEMO 1: usuários (SEC$USERS) e atributos",
     recorte("02_demo1_usuarios_privilegios.txt", "/* Alteração de usuário", "/* Remoção de usuário")),
    ("02_privilegios_roles.png", f"isql — SYSDBA@{DB}  |  DEMO 1: privilégios por role (RDB$USER_PRIVILEGES)",
     recorte("02_demo1_usuarios_privilegios.txt", "SELECT CAST(TRIM(RDB$USER)", None, 40)),
    ("03_bruno_permitido.png", f"isql — BRUNO_VENDAS@{DB}  |  DEMO 1: operações PERMITIDAS",
     recorte("02b_demo1_teste_bruno.txt", "-- Quem sou eu", None, 42)),
    ("04_bruno_negado.png", f"isql — BRUNO_VENDAS@{DB}  |  DEMO 2: controle de acesso (operações NEGADAS)",
     recorte("03_demo2_controle_acesso.txt", "-- [NEGADO] Excluir", "-- [NEGADO] DDL", 40, pular=("After line",))),
    ("05_bruno_negado_ddl_escalada.png", f"isql — BRUNO_VENDAS@{DB}  |  DEMO 2: DDL e escalada de privilégio bloqueados",
     recorte("03_demo2_controle_acesso.txt", "-- [NEGADO] DDL", None, 44, pular=("After line",))),
    ("06_rls_cli_alfa.png", f"isql — CLI_ALFA@{DB}  |  DEMO 3: segurança em nível de linha (view + função DEFINER)",
     recorte("04b_demo3_rls_cli_alfa.txt", "SELECT CURRENT_USER", None, 44, pular=("After line",))),
    ("07_rls_cli_beta.png", f"isql — CLI_BETA@{DB}  |  DEMO 3: MESMA consulta, outro usuário, outras linhas",
     recorte("04c_demo3_rls_cli_beta.txt", "SELECT CURRENT_USER", "-- [NEGADO] acesso direto", 20)),
    ("08_mascaramento_carlos.png", f"isql — CARLOS_ANALISTA@{DB}  |  DEMO 3: mascaramento de dados pessoais (LGPD)",
     recorte("04d_demo3_mascaramento_carlos.txt", "-- [PERMITIDO] dados pessoais", None, 40, pular=("After line",))),
    ("09_cripto_aes_hash.png", f"isql — SYSDBA@{DB}  |  DEMO 4: criptografia de coluna AES-256 + SHA-256",
     recorte("05_demo4_criptografia.txt", "/* Como o dado fica ARMAZENADO", "/* -----", 40)),
    ("10_cripto_rsa_assinatura.png", f"isql — SYSDBA@{DB}  |  DEMO 4: assinatura digital RSA detecta adulteração",
     recorte("05_demo4_criptografia.txt", "SELECT P.ID, P.VALOR_TOTAL", "ROLLBACK", 40)),
    ("11_wirecrypt_tde.png", f"isql — SYSDBA@{DB}  |  DEMO 4: canal criptografado (WireCrypt) e TDE sem plugin",
     recorte("05_demo4_criptografia.txt", "SELECT MON$USER", "/* Alternativa", 30)),
    ("12_cripto_ana_vs_bruno.png", f"isql — BRUNO_VENDAS@{DB}  |  DEMO 4: sem R_FINANCEIRO não há decifragem",
     recorte("05c_demo4_cripto_bruno.txt", "-- Leitura direta", None, 30)),
    ("13_sniffing_wirecrypt.png", "tcpdump (nicolaka/netshoot)  |  DEMO 4: captura de pacotes COM e SEM WireCrypt",
     recorte("05d_demo4_captura_rede.txt", None, None, 30)),
    ("14_auditoria_trilha.png", f"isql — DIANA_AUDITORA (R_AUDITOR)@{DB}  |  DEMO 5: trilha de auditoria",
     recorte("06d_demo5_consulta_auditoria.txt", "-- Quem alterou", "-- Monitoramento", 44)),
    ("15_auditoria_tentativas_apagar.png", f"isql — ANA_GERENTE@{DB}  |  DEMO 5: log imutável e conexão bloqueada",
     recorte("06b_demo5_acoes_ana.txt", "-- [NEGADO] tentar apagar", None, 20, pular=("After line",))
     + ["", "$ isql -user INTRUSO -password ***** localhost:portal_b2b.fdb"]
     + recorte("06c_demo5_intruso_bloqueado.txt")),
    ("16_trace_audit_log.png", "cat /var/log/fbaudit/audit_portal_b2b.log  |  DEMO 5: auditoria de sistema (trace)",
     recorte("06e_demo5_trace_audit_log.txt", "ERROR AT JStatement::prepare", None, 26)),
    ("17_definer_invoker.png", f"isql — BRUNO_VENDAS@{DB}  |  DEMO 6: SQL SECURITY DEFINER x INVOKER",
     recorte("07b_demo6_procedures_bruno.txt", "-- [NEGADO] Atualização direta", "-- ===================== SQL INJECTION", 40, pular=("After line",))),
    ("18_sql_injection_procedure.png", f"isql — BRUNO_VENDAS@{DB}  |  DEMO 6: SQL Injection em EXECUTE STATEMENT",
     recorte("07b_demo6_procedures_bruno.txt", "-- ATAQUE 2", "SELECT 'fim", 40)),
    ("19_sql_injection_python.png", "python3 sql_injection_demo.py  |  DEMO 6: aplicação vulnerável x parametrizada",
     recorte("07c_demo6_sql_injection_python.txt", "[Tautologia", "[UNION para ler CPFs", 30)
     + recorte("07c_demo6_sql_injection_python.txt", "[UNION para ler CPFs", "======", 8)),
    ("20_revoke.png", f"isql — SYSDBA / BRUNO_VENDAS@{DB}  |  DEMO 7: REVOKE e comportamento após a revogação",
     recorte("08_demo7_revogacao.txt", "-- 1) Retira", "SELECT CAST(TRIM(RDB$RELATION_NAME) AS VARCHAR(20)) AS ROLES", 40)),
    ("21_pos_revoke_bruno.png", f"isql — BRUNO_VENDAS@{DB}  |  DEMO 7: nova conexão após o REVOKE",
     recorte("08b_demo7_pos_revogacao_bruno.txt", "-- [AINDA PERMITIDO] SELECT", None, 40, pular=("After line",))),
    ("22_revoke_sessao_ativa.png", "python3 revogacao_sessao_ativa.py  |  DEMO 7: REVOKE x sessão já aberta e cascata",
     recorte("08c_demo7_revogacao_sessao_ativa.txt", "PARTE 1", None, 30)),
    ("23_forca_bruta.png", "python3 forca_bruta.py  |  Simulação de força bruta na autenticação",
     recorte("08d_forca_bruta_atraso.txt", "Ataque", None, 20)),
    ("24_atomicidade.png", f"isql — SYSDBA@{DB}  |  DEMO 8: atomicidade, savepoint e consistência",
     recorte("09_demo8_transacoes.txt", "SELECT SKU, ESTOQUE", "/* ---------- CONSISTÊNCIA", 46, pular=("After line",))),
    ("25_concorrencia_mvcc.png", "python3 concorrencia_isolamento.py  |  DEMO 8: MVCC, isolamento e conflitos",
     recorte("09b_demo8_concorrencia.txt", "CENÁRIO 1", None, 32)),
    ("26_queda_servidor.png", "bash 09c_demo8_queda_servidor.sh  |  DEMO 8: kill -9 no servidor durante a transação",
     recorte("09c_demo8_queda_servidor.txt", None, None, 30, pular=("IPV6",))),
    ("27_backup.png", "bash 10_backup_seguro.sh  |  Backup gbak, risco e proteção com AES-256",
     recorte("10_backup_seguro.txt", "=== 2)", "=== 5)", 44)),
    ("28_forca_bruta_mensagem.png", "isql  |  Falha de login: mesma mensagem para senha errada e usuário inexistente",
     recorte("02c_demo1_falhas_login.txt")),
    ("29_intruso_sem_grant_conecta.png", f"isql — INTRUSO@{DB}  |  Usuário sem GRANT conecta e lê o catálogo do sistema",
     recorte("02d_demo1_intruso_sem_grant.txt")),
]

for nome, titulo, linhas in P:
    desenha(nome, titulo, linhas)

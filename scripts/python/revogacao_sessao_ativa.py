"""
GRUPO 5 - FIREBIRD 5.0 | DEMO 7 (avançada) - REVOKE x sessões JÁ ABERTAS
Pergunta: se eu revogo um privilégio, o usuário que JÁ está conectado perde o acesso na hora?
Também testa: REVOKE de quem concedeu com WITH GRANT OPTION propaga (cascata)?
"""
import warnings
from firebird.driver import connect, driver_config, DatabaseError
warnings.filterwarnings("ignore")

driver_config.fb_client_library.value = "/opt/firebird/lib/libfbclient.so"
DB = "firebird:/var/lib/firebird/data/portal_b2b.fdb"


def tenta(con, sql, rotulo):
    cur = con.cursor()
    try:
        cur.execute(sql)
        print(f"   [{rotulo}] OK ->", cur.fetchone())
    except DatabaseError as e:
        print(f"   [{rotulo}] NEGADO ->", " | ".join(str(e).splitlines()[:1]))
    finally:
        try:
            con.commit()
        except Exception:
            pass


adm = connect(DB, user="SYSDBA", password="masterkey")
a = adm.cursor()

print("PARTE 1 - REVOKE com sessão ativa")
print("-" * 70)
a.execute("GRANT SELECT ON CONTATOS TO USER CARLOS_ANALISTA"); adm.commit()
carlos = connect(DB, user="CARLOS_ANALISTA", password="Carlos#Bi2026")
print("1) Carlos conectou e recebeu SELECT em CONTATOS:")
tenta(carlos, "SELECT COUNT(*) FROM CONTATOS", "sessão antiga")

a.execute("REVOKE SELECT ON CONTATOS FROM USER CARLOS_ANALISTA"); adm.commit()
print("2) SYSDBA executou REVOKE SELECT ON CONTATOS FROM CARLOS_ANALISTA (COMMIT)")
tenta(carlos, "SELECT COUNT(*) FROM CONTATOS", "sessão antiga")
carlos2 = connect(DB, user="CARLOS_ANALISTA", password="Carlos#Bi2026")
tenta(carlos2, "SELECT COUNT(*) FROM CONTATOS", "sessão NOVA ")
print("   => privilégios ficam em CACHE na conexão; o REVOKE só vale para novas conexões.")

print("3) Mitigação: o administrador encerra as sessões do usuário via MON$ATTACHMENTS")
a.execute("DELETE FROM MON$ATTACHMENTS WHERE MON$USER = 'CARLOS_ANALISTA'"); adm.commit()
tenta(carlos, "SELECT COUNT(*) FROM CONTATOS", "sessão antiga")
for c in (carlos, carlos2):
    try:
        c.close()
    except Exception:
        pass

print()
print("PARTE 2 - WITH GRANT OPTION e revogação em cascata")
print("-" * 70)
a.execute("GRANT SELECT ON V_VENDAS_POR_FORNECEDOR TO USER ANA_GERENTE WITH GRANT OPTION"); adm.commit()
ana = connect(DB, user="ANA_GERENTE", password="Ana#Gerente2026")
ana.cursor().execute("GRANT SELECT ON V_VENDAS_POR_FORNECEDOR TO USER BRUNO_VENDAS"); ana.commit()
ana.close()
print("1) SYSDBA -> ANA (WITH GRANT OPTION) -> ANA concedeu a BRUNO")
a.execute("""SELECT TRIM(RDB$USER), TRIM(RDB$GRANTOR), RDB$GRANT_OPTION FROM RDB$USER_PRIVILEGES
             WHERE RDB$RELATION_NAME='V_VENDAS_POR_FORNECEDOR' AND RDB$USER IN ('ANA_GERENTE','BRUNO_VENDAS')""")
for r in a.fetchall():
    print("   usuario=%-14s concedido_por=%-12s grant_option=%s" % r)
adm.commit()
b = connect(DB, user="BRUNO_VENDAS", password="Bruno#Vendas2026")
tenta(b, "SELECT COUNT(*) FROM V_VENDAS_POR_FORNECEDOR", "Bruno antes")
b.close()

a.execute("REVOKE SELECT ON V_VENDAS_POR_FORNECEDOR FROM USER ANA_GERENTE"); adm.commit()
print("2) SYSDBA revogou o privilégio da ANA")
a.execute("""SELECT TRIM(RDB$USER), TRIM(RDB$GRANTOR) FROM RDB$USER_PRIVILEGES
             WHERE RDB$RELATION_NAME='V_VENDAS_POR_FORNECEDOR' AND RDB$USER IN ('ANA_GERENTE','BRUNO_VENDAS')""")
rest = a.fetchall(); adm.commit()
print("   privilégios restantes:", rest if rest else "nenhum -> o REVOKE foi propagado em CASCATA para quem recebeu da Ana")
b = connect(DB, user="BRUNO_VENDAS", password="Bruno#Vendas2026")
tenta(b, "SELECT COUNT(*) FROM V_VENDAS_POR_FORNECEDOR", "Bruno depois")
b.close()

print("3) (Conferência) REVOKE ... GRANTED BY ANA_GERENTE - nada mais a remover, apenas aviso")
a.execute("REVOKE SELECT ON V_VENDAS_POR_FORNECEDOR FROM USER BRUNO_VENDAS GRANTED BY ANA_GERENTE"); adm.commit()
b = connect(DB, user="BRUNO_VENDAS", password="Bruno#Vendas2026")
tenta(b, "SELECT COUNT(*) FROM V_VENDAS_POR_FORNECEDOR", "Bruno final")
b.close()
adm.close()

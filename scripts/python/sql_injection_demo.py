"""
GRUPO 5 - FIREBIRD 5.0 | DEMO 6 (aplicação) - SQL Injection em código cliente
Simula a camada de aplicação do Portal B2B conectada como BRUNO_VENDAS.
Executar:  cd ambiente && docker compose run --rm cliente /scripts/python/sql_injection_demo.py
"""
from firebird.driver import connect, driver_config, DatabaseError

driver_config.fb_client_library.value = "/opt/firebird/lib/libfbclient.so"
DB = "firebird:/var/lib/firebird/data/portal_b2b.fdb"   # 'firebird' = nome do serviço no docker compose


def linha(t=""):
    print("\n" + "=" * 78 + ("\n" + t if t else ""))


def busca_vulneravel(cur, cnpj):
    # ERRADO: concatena a entrada do usuário diretamente no SQL
    sql = f"SELECT ID, RAZAO_SOCIAL, CNPJ FROM EMPRESAS WHERE CNPJ = '{cnpj}'"
    print("SQL enviado ao servidor:\n   ", sql)
    cur.execute(sql)
    return cur.fetchall()


def busca_segura(cur, cnpj):
    # CERTO: comando preparado com parâmetro posicional (?)
    sql = "SELECT ID, RAZAO_SOCIAL, CNPJ FROM EMPRESAS WHERE CNPJ = ?"
    print("SQL enviado ao servidor:\n   ", sql, "   parâmetros:", [cnpj])
    cur.execute(sql, [cnpj])
    return cur.fetchall()


with connect(DB, user="BRUNO_VENDAS", password="Bruno#Vendas2026") as con:
    cur = con.cursor()
    ataques = {
        "Entrada legítima": "11111111000101",
        "Tautologia ' OR '1'='1": "x' OR '1'='1",
        "UNION para ler PEDIDOS de todos os clientes":
            "x' UNION SELECT ID, 'PEDIDO de ' || CLIENTE_ID || ' valor ' || VALOR_TOTAL, CRIADO_POR FROM PEDIDOS --",
        "UNION para ler CPFs (tabela sem permissão)":
            "x' UNION SELECT ID, NOME, CPF FROM CONTATOS --",
    }
    for titulo, entrada in ataques.items():
        linha(f"[{titulo}]  entrada = {entrada!r}")
        print("--- versão VULNERÁVEL (concatenação) ---")
        try:
            for r in busca_vulneravel(cur, entrada):
                print("   ->", r)
        except DatabaseError as e:
            print("   ERRO DO SGBD:", str(e).splitlines()[0])
        con.rollback()
        print("--- versão SEGURA (parametrizada) ---")
        try:
            rows = busca_segura(cur, entrada)
            print("   ->", rows if rows else "nenhuma linha (entrada tratada como DADO)")
        except DatabaseError as e:
            print("   ERRO DO SGBD:", " | ".join(str(e).splitlines()[:4]))
            print("   (o valor foi rejeitado como DADO longo demais p/ CNPJ CHAR(14) - nunca executado como SQL)")
        con.rollback()

linha("CONCLUSÕES")
print("""1) A concatenação permitiu alterar a lógica do SQL (tautologia e UNION).
2) O ataque a CONTATOS falhou: o MENOR PRIVILÉGIO limitou o estrago - a conta
   da aplicação não tem SELECT nessa tabela (defesa em profundidade).
3) Com parâmetros (?), o Firebird compila o comando ANTES de receber o valor:
   a entrada nunca é interpretada como código.""")

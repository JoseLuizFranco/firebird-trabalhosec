"""
GRUPO 5 - FIREBIRD 5.0 | DEMO 8 (concorrência) - MVCC, isolamento e conflitos
Duas sessões simultâneas (A e B) sobre o Portal B2B.
"""
from firebird.driver import (connect, driver_config, DatabaseError, TPB, Isolation,
                             TraAccessMode)

driver_config.fb_client_library.value = "/opt/firebird/lib/libfbclient.so"
DB = "firebird:/var/lib/firebird/data/portal_b2b.fdb"


def estoque(cur):
    cur.execute("SELECT ESTOQUE FROM PRODUTOS WHERE SKU='DLT-001'")
    return cur.fetchone()[0]


A = connect(DB, user="SYSDBA", password="masterkey")
B = connect(DB, user="SYSDBA", password="masterkey")

print("CENÁRIO 1 - Leitura não bloqueia escrita (MVCC) e SNAPSHOT é estável")
print("-" * 72)
tb = B.transaction_manager(TPB(isolation=Isolation.SNAPSHOT).get_buffer())
tb.begin(); cb = tb.cursor()
print("B (SNAPSHOT) lê estoque:", estoque(cb))
ca = A.cursor()
ca.execute("UPDATE PRODUTOS SET ESTOQUE = ESTOQUE - 100 WHERE SKU='DLT-001'")
print("A atualiza estoque -100 (sem esperar B) ... e faz COMMIT")
A.commit()
print("B relê dentro da MESMA transação:", estoque(cb), " <- não vê a mudança (leitura repetível)")
tb.commit(); tb.begin(); cb = tb.cursor()
print("B em NOVA transação:", estoque(cb))
tb.commit()

print()
print("CENÁRIO 2 - READ COMMITTED vê dados confirmados por outros")
print("-" * 72)
tb = B.transaction_manager(TPB(isolation=Isolation.READ_COMMITTED_READ_CONSISTENCY).get_buffer())
tb.begin(); cb = tb.cursor()
print("B (READ COMMITTED) lê:", estoque(cb))
ca.execute("UPDATE PRODUTOS SET ESTOQUE = ESTOQUE + 100 WHERE SKU='DLT-001'")
print("A atualiza +100 mas AINDA NÃO confirmou")
print("B lê:", estoque(cb), " <- sem leitura suja (dirty read impossível)")
A.commit()
print("A confirmou (COMMIT)")
print("B lê:", estoque(cb), " <- agora vê o valor confirmado")
tb.commit()

print()
print("CENÁRIO 3 - Atualização concorrente do MESMO registro (lost update evitado)")
print("-" * 72)
tb = B.transaction_manager(TPB(isolation=Isolation.SNAPSHOT, lock_timeout=0).get_buffer())
tb.begin(); cb = tb.cursor()
ca.execute("UPDATE PEDIDOS SET STATUS='FATURADO' WHERE ID=3")
print("A alterou o pedido 3 (não confirmou)")
try:
    cb.execute("UPDATE PEDIDOS SET STATUS='CANCELADO' WHERE ID=3")
    print("B alterou também (inesperado)")
except DatabaseError as e:
    print("B tentou alterar o mesmo pedido ->", " | ".join(str(e).splitlines()[:3]))
A.commit()
tb.rollback()
print("O Firebird detecta o conflito: nenhuma atualização é perdida silenciosamente.")

print()
print("CENÁRIO 4 - Falha no meio da transação: ROLLBACK automático")
print("-" * 72)
ca.execute("SELECT COUNT(*) FROM PEDIDOS"); antes = ca.fetchone()[0]; A.commit()
try:
    ca.execute("INSERT INTO PEDIDOS (CLIENTE_ID, FORNECEDOR_ID, VALOR_TOTAL) VALUES (1,3,10)")
    ca.execute("INSERT INTO PEDIDOS (CLIENTE_ID, FORNECEDOR_ID, VALOR_TOTAL) VALUES (1,3,-5)")  # CHECK falha
    A.commit()
except DatabaseError as e:
    print("Erro no 2º INSERT:", str(e).splitlines()[0])
    A.rollback()
    print("Aplicação executou ROLLBACK da transação inteira")
ca.execute("SELECT COUNT(*) FROM PEDIDOS"); print(f"Pedidos antes={antes} depois={ca.fetchone()[0]}")
A.commit()
A.close(); B.close()

#!/usr/bin/env bash
# =====================================================================
# GRUPO 5 - FIREBIRD 5.0 | DEMO 4 (rede) - Captura de pacotes (sniffing)
# Compara o tráfego cliente/servidor COM e SEM WireCrypt.
# Requer: imagem nicolaka/netshoot (tcpdump) e o cliente fb5-cliente-python.
# =====================================================================
set -u
NET=ambiente_default
SEGREDO="CPF 123.456.789-09 Cartao 4111-1111-1111-1111"

prepara() {  # prepara CONTAINER WIRECRYPT
  docker rm -f $1 >/dev/null 2>&1
  docker run -d --name $1 --network $NET -e FIREBIRD_ROOT_PASSWORD=masterkey \
     -e FIREBIRD_CONF_WireCrypt=$2 firebirdsql/firebird:5 >/dev/null
  sleep 6
  docker exec $1 bash -c "echo \"CREATE DATABASE '/tmp/t.fdb' USER SYSDBA PASSWORD 'masterkey'; CREATE TABLE T (DADO VARCHAR(100)); COMMIT; INSERT INTO T VALUES ('$SEGREDO'); COMMIT;\" | /opt/firebird/bin/isql -q" >/dev/null 2>&1
}

captura() {  # captura CONTAINER
  docker rm -f sniffer >/dev/null 2>&1
  docker run -d --name sniffer --network container:$1 nicolaka/netshoot \
     tcpdump -i eth0 -s 0 -A -nn 'tcp port 3050' >/dev/null
  sleep 3
  docker run --rm -i --network $NET --entrypoint /opt/firebird/bin/isql fb5-cliente-python \
     -q -user SYSDBA -password masterkey $1:/tmp/t.fdb <<< "SELECT DADO FROM T;" >/dev/null 2>&1
  sleep 2
  docker logs sniffer 2>/dev/null > /tmp/captura_$1.txt
  docker rm -f sniffer >/dev/null 2>&1
}

for modo in Disabled Required; do
  nome=fb5-wire-$(echo $modo | tr A-Z a-z)
  echo "======================================================================"
  echo " Servidor com WireCrypt = $modo"
  echo "======================================================================"
  prepara $nome $modo
  captura $nome
  echo "Pacotes capturados: $(grep -c 'IP ' /tmp/captura_$nome.txt)"
  echo "Procurando o segredo em texto claro no tráfego..."
  if grep -q "123.456.789-09" /tmp/captura_$nome.txt; then
    echo ">>> VAZOU! Trecho do pacote capturado:"
    grep -o "CPF 123.456.789-09.\{0,40\}" /tmp/captura_$nome.txt | head -1 | sed 's/^/    /'
    grep -o "SELECT DADO FROM T" /tmp/captura_$nome.txt | head -1 | sed 's/^/    comando SQL visível: /'
  else
    echo ">>> Nada legível: o conteúdo trafegou cifrado (ChaCha/Arc4)."
    echo "    Amostra do payload capturado:"
    grep -A2 'length [1-9][0-9][0-9]' /tmp/captura_$nome.txt | tail -2 | cut -c1-70 | sed 's/^/    /'
  fi
  docker rm -f $nome >/dev/null 2>&1
  echo
done

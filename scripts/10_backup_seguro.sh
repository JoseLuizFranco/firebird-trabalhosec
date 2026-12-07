#!/usr/bin/env bash
# =====================================================================
# GRUPO 5 - FIREBIRD 5.0 | Backup, restauração e proteção dos arquivos
# =====================================================================
C=fb5-sec
DB=/var/lib/firebird/data/portal_b2b.fdb
AUTH="-user SYSDBA -password masterkey"
ex() { docker exec $C bash -c "$1" 2>&1; }

echo "=== 1) Backup LÓGICO com gbak (via Services API, consistente e online) ==="
ex "/opt/firebird/bin/gbak -b -g -v -se localhost:service_mgr $DB /backup/portal_b2b.fbk $AUTH" | grep -E "writing (data for table|privilege)|closing file|total" | head -8
ex "/opt/firebird/bin/gbak -b -g -se localhost:service_mgr $DB /backup/portal_b2b.fbk $AUTH -st t" | tail -2
ex "ls -l /backup/portal_b2b.fbk"

echo
cp_dir=$(mktemp -d)
docker cp $C:/backup/portal_b2b.fbk "$cp_dir/portal_b2b.fbk"
echo "=== 2) RISCO: o .fbk NÃO é criptografado - dados legíveis com um simples 'strings' ==="
strings "$cp_dir/portal_b2b.fbk" | grep -E '@(alfa|beta|acme)|Mariana|Rafael' | head -5
echo "--- CPFs presentes no arquivo:"
strings "$cp_dir/portal_b2b.fbk" | grep -oE '\b[0-9]{11}\b' | head -4
echo "--- já a conta bancária cifrada (AES) NÃO aparece em claro:"
strings "$cp_dir/portal_b2b.fbk" | grep -c '00012345-6'

echo
echo "=== 3) Proteção: criptografar (AES-256 + PBKDF2) e gerar hash de integridade ==="
export BKP_PASS='Senha-Do-Cofre-2026!'     # em produção: cofre de segredos (Vault, KMS)
openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -in "$cp_dir/portal_b2b.fbk" \
        -out "$cp_dir/portal_b2b.fbk.enc" -pass env:BKP_PASS
sha256sum "$cp_dir/portal_b2b.fbk.enc" | sed "s#$cp_dir/##" > "$cp_dir/portal_b2b.fbk.enc.sha256"
chmod 600 "$cp_dir"/portal_b2b.fbk.enc*
ls -l "$cp_dir" | sed "s#$cp_dir##"
echo "--- conteúdo legível no backup cifrado (esperado: 0 ocorrências):"
strings "$cp_dir/portal_b2b.fbk.enc" | grep -cE 'Mariana|alfa\.com' 
echo "--- verificação de integridade:"
(cd "$cp_dir" && sha256sum -c portal_b2b.fbk.enc.sha256)

echo
echo "=== 4) Restauração (decifrar -> gbak -c em um banco NOVO) ==="
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -in "$cp_dir/portal_b2b.fbk.enc" \
        -out "$cp_dir/restaurado.fbk" -pass env:BKP_PASS && echo "backup decifrado"
docker cp "$cp_dir/restaurado.fbk" $C:/backup/restaurado.fbk
ex "chown firebird:firebird /backup/restaurado.fbk; rm -f /backup/portal_restaurado.fdb; /opt/firebird/bin/gbak -c -se localhost:service_mgr /backup/restaurado.fbk /backup/portal_restaurado.fdb $AUTH && echo 'restauração concluída'"
echo "SELECT (SELECT COUNT(*) FROM EMPRESAS) EMPRESAS, (SELECT COUNT(*) FROM PEDIDOS) PEDIDOS, (SELECT COUNT(*) FROM AUDITORIA_LOG) LOGS FROM RDB\$DATABASE;" \
  | docker exec -i $C /opt/firebird/bin/isql -q $AUTH localhost:/backup/portal_restaurado.fdb 2>&1
echo "--- os privilégios (GRANTs) viajam DENTRO do backup:"
echo "SELECT COUNT(*) AS GRANTS_RESTAURADOS FROM RDB\$USER_PRIVILEGES WHERE RDB\$USER STARTING WITH 'R_';" \
  | docker exec -i $C /opt/firebird/bin/isql -q $AUTH localhost:/backup/portal_restaurado.fdb 2>&1

echo
echo "=== 5) Backup FÍSICO incremental com nbackup (nível 0 = completo, nível 1 = diferencial) ==="
ex "rm -f /backup/portal_n*.nbk; /opt/firebird/bin/nbackup $AUTH -B 0 localhost:$DB /backup/portal_n0.nbk && echo 'nível 0 ok'"
echo "UPDATE PRODUTOS SET ESTOQUE = ESTOQUE + 1; COMMIT;" | docker exec -i $C /opt/firebird/bin/isql -q $AUTH localhost:$DB
ex "/opt/firebird/bin/nbackup $AUTH -B 1 localhost:$DB /backup/portal_n1.nbk && echo 'nível 1 ok'"
ex "ls -l /backup/*.nbk"

echo
echo "=== 6) Permissões dos arquivos no servidor (somente o usuário 'firebird') ==="
ex "chmod 600 /backup/*.fbk /backup/*.nbk /backup/*.fdb; chown firebird:firebird /backup/*; ls -l /backup; ls -l $DB"
rm -rf "$cp_dir"

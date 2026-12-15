#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:3000}"
DEMO_USER="${DEMO_USER:-andi}"
DEMO_PASSWORD="${DEMO_PASSWORD:-User123!}"
DEMO_RECIPIENT="${DEMO_RECIPIENT:-kantin}"
DEMO_AMOUNT="${DEMO_AMOUNT:-15000}"

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

json_value() {
  sed -n "s/.*\"$1\":\"\{0,1\}\([^\",}]*\).*/\1/p" | head -n 1
}

new_uuid() {
  if command -v uuidgen >/dev/null 2>&1; then
    uuidgen | tr 'A-F' 'a-f'
  elif [ -r /proc/sys/kernel/random/uuid ]; then
    cat /proc/sys/kernel/random/uuid
  else
    node -e 'console.log(require("node:crypto").randomUUID())'
  fi
}

TOKEN="$(curl -sS -X POST "$BASE_URL/api/auth/login" \
  -H 'Content-Type: application/json' \
  -d "{\"username\":\"$DEMO_USER\",\"password\":\"$DEMO_PASSWORD\"}" | json_value accessToken)"
if [ -z "$TOKEN" ]; then
  echo "Login $DEMO_USER gagal. Pastikan aplikasi sudah jalan di $BASE_URL." >&2
  exit 1
fi

RECIPIENT_ID="$(curl -sS "$BASE_URL/api/me/recipients?search=$DEMO_RECIPIENT" \
  -H "Authorization: Bearer $TOKEN" | tr '{' '\n' | grep "\"username\":\"$DEMO_RECIPIENT\"" | json_value id || true)"
if [ -z "$RECIPIENT_ID" ]; then
  echo "Penerima $DEMO_RECIPIENT tidak ditemukan." >&2
  exit 1
fi

get_balance() {
  curl -sS "$BASE_URL/api/me/wallet" -H "Authorization: Bearer $TOKEN" | json_value balance
}

BALANCE_BEFORE="$(get_balance)"
KEY="$(new_uuid)"
BODY="{\"recipientUserId\":\"$RECIPIENT_ID\",\"amount\":$DEMO_AMOUNT,\"note\":\"Demo double pay\"}"

echo "Login sebagai $DEMO_USER, kirim $DEMO_AMOUNT ke $DEMO_RECIPIENT"
echo "Saldo awal       : $BALANCE_BEFORE"
echo "Idempotency-Key  : $KEY"
echo "Mengirim 2 request bersamaan dengan key yang sama..."

send_transfer() {
  curl -sS -o "$TMP_DIR/body$1" -D "$TMP_DIR/headers$1" -w '%{http_code}' \
    -X POST "$BASE_URL/api/me/transfers" \
    -H "Authorization: Bearer $TOKEN" \
    -H "Idempotency-Key: $KEY" \
    -H 'Content-Type: application/json' \
    -d "$BODY" > "$TMP_DIR/status$1"
}

send_transfer 1 &
send_transfer 2 &
wait

for i in 1 2; do
  STATUS="$(cat "$TMP_DIR/status$i")"
  if grep -qi '^idempotent-replayed: true' "$TMP_DIR/headers$i"; then
    REPLAYED=true
  else
    REPLAYED=false
  fi
  TRANSACTION_ID="$(json_value transactionId < "$TMP_DIR/body$i")"
  echo "Request $i: HTTP $STATUS, Idempotent-Replayed: $REPLAYED, transactionId: $TRANSACTION_ID"
done

BALANCE_AFTER="$(get_balance)"
echo "Saldo akhir      : $BALANCE_AFTER"
echo "Saldo berkurang  : $((BALANCE_BEFORE - BALANCE_AFTER)) (harusnya $DEMO_AMOUNT, sekali saja)"

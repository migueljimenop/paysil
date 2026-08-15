#!/usr/bin/env bash
# ===========================================================================
# Genera una CA de prueba local y certificados X.509v3 para mTLS entre los
# servicios del sandbox interno de Portal SFA.
#
# IMPORTANTE: son SOLO para desarrollo/pruebas. Nunca usar en producción.
# En producción se usan certificados EV emitidos por una AC habilitada.
# La carpeta certs/ está excluida del control de versiones (.gitignore).
# ===========================================================================
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CERTS_DIR="$ROOT/certs"
CA_DIR="$CERTS_DIR/ca"
mkdir -p "$CA_DIR" "$CERTS_DIR/gateway" "$CERTS_DIR/sim-a" "$CERTS_DIR/sim-b" "$CERTS_DIR/sim-c"

# --- 1. Autoridad Certificadora local (solo dev) ---
if [ ! -f "$CA_DIR/ca.key" ]; then
  openssl req -x509 -newkey rsa:2048 -nodes \
    -keyout "$CA_DIR/ca.key" -out "$CA_DIR/ca.crt" \
    -days 3650 -subj "/C=CL/O=Portal SFA Dev/CN=Portal SFA Local CA" \
    -addext "basicConstraints=critical,CA:TRUE" \
    -addext "keyUsage=critical,keyCertSign,cRLSign"
  echo "[ok] CA local generada: $CA_DIR/ca.crt"
else
  echo "[skip] CA ya existe"
fi

# --- 2. Función para emitir un certificado de servidor/cliente firmado ---
issue() {
  local name="$1"
  local dir="$CERTS_DIR/$2"
  local cn="$3"
  local san="$4"
  if [ -f "$dir/$name.key" ]; then
    echo "[skip] $name ya existe"
    return
  fi
  openssl req -newkey rsa:2048 -nodes \
    -keyout "$dir/$name.key" -out "$dir/$name.csr" \
    -subj "/C=CL/O=Portal SFA Dev/CN=$cn"
  # extensiones de cliente+servidor (mTLS) y SANs
  cat > "$dir/$name.ext" <<EOF
subjectAltName = $san
basicConstraints = CA:FALSE
keyUsage = digitalSignature, keyEncipherment
extendedKeyUsage = serverAuth, clientAuth
EOF
  openssl x509 -req -in "$dir/$name.csr" \
    -CA "$CA_DIR/ca.crt" -CAkey "$CA_DIR/ca.key" -CAcreateserial \
    -out "$dir/$name.crt" -days 825 \
    -extfile "$dir/$name.ext"
  echo "[ok] $name emitido -> $dir/$name.crt"
}

issue gateway "gateway" "portal-sfa-gateway" "DNS:localhost,DNS:gateway,IP:127.0.0.1"
issue sim-a   "sim-a"     "portal-sfa-sim-a"    "DNS:localhost,DNS:sim-a,IP:127.0.0.1"
issue sim-b   "sim-b"     "portal-sfa-sim-b"    "DNS:localhost,DNS:sim-b,IP:127.0.0.1"
issue sim-c   "sim-c"     "portal-sfa-sim-c"    "DNS:localhost,DNS:sim-c,IP:127.0.0.1"

echo
echo "Certificados de desarrollo generados en $CERTS_DIR"
echo "Recuerda: se ignoran por git. No usar en producción."

#!/bin/sh
# HTTPS on the home network, so the iPhone gets the real PWA (service worker, offline, share sheet) from this Mac.
# Makes a private certificate authority once (.cache/certs/ca.*, never leaves this Mac) and a server certificate
# for this Mac's .local name and its current IP addresses, signed by it. Run it again when the IP changes.
# The iPhone trusts the authority after installing ca.crt once (see README › On the iPhone over Wi-Fi).
set -e
cd "$(dirname "$0")/.."
dir=.cache/certs
mkdir -p "$dir"
host="$(scutil --get LocalHostName 2>/dev/null || hostname -s).local"
ips=$(ifconfig | awk '/inet / && $2 != "127.0.0.1" { print $2 }')

if [ ! -f "$dir/ca.key" ]; then
  openssl req -x509 -newkey rsa:2048 -nodes -keyout "$dir/ca.key" -out "$dir/ca.crt" -days 3650 -sha256 \
    -subj "/CN=Laughprint local CA ($host)" \
    -addext "basicConstraints=critical,CA:TRUE" -addext "keyUsage=critical,keyCertSign,cRLSign" 2>/dev/null
  chmod 600 "$dir/ca.key"
fi

san="DNS:$host,DNS:localhost,IP:127.0.0.1"
for ip in $ips; do san="$san,IP:$ip"; done
openssl req -newkey rsa:2048 -nodes -keyout "$dir/server.key" -out "$dir/server.csr" -subj "/CN=$host" 2>/dev/null
# iOS accepts server certificates of at most 825 days, with the name in subjectAltName and serverAuth
printf 'subjectAltName=%s\nextendedKeyUsage=serverAuth\nkeyUsage=critical,digitalSignature,keyEncipherment\nbasicConstraints=CA:FALSE\n' "$san" > "$dir/server.ext"
openssl x509 -req -in "$dir/server.csr" -CA "$dir/ca.crt" -CAkey "$dir/ca.key" -CAcreateserial -out "$dir/server.crt" \
  -days 800 -sha256 -extfile "$dir/server.ext" 2>/dev/null
rm -f "$dir/server.csr"
chmod 600 "$dir/server.key"
echo "certificate for $san"

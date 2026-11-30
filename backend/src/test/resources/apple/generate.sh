#!/usr/bin/env sh
# Regenerates the test-only certificate chain. Requires OpenSSL 1.1.1+.
set -eu
cd "$(dirname "$0")"
OPENSSL=${OPENSSL:-openssl}

$OPENSSL req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes \
  -keyout root.key -out root.pem -days 3650 -subj '/CN=DishFilm Test Root' \
  -addext 'basicConstraints=critical,CA:TRUE' \
  -addext 'keyUsage=critical,keyCertSign,cRLSign'

$OPENSSL req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes \
  -keyout intermediate.key -out intermediate.csr -subj '/CN=DishFilm Test Intermediate'
$OPENSSL x509 -req -in intermediate.csr -CA root.pem -CAkey root.key -CAcreateserial \
  -out intermediate.pem -days 3650 -extfile intermediate.ext

$OPENSSL req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes \
  -keyout leaf.key -out leaf.csr -subj '/CN=DishFilm Test Leaf'
$OPENSSL x509 -req -in leaf.csr -CA intermediate.pem -CAkey intermediate.key -CAcreateserial \
  -out leaf.pem -days 3650 -extfile leaf.ext

$OPENSSL req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes \
  -keyout intermediate-no-oid.key -out intermediate-no-oid.csr \
  -subj '/CN=DishFilm Test Intermediate No OID'
$OPENSSL x509 -req -in intermediate-no-oid.csr -CA root.pem -CAkey root.key -CAcreateserial \
  -out intermediate-no-oid.pem -days 3650 -extfile intermediate-no-oid.ext

$OPENSSL req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes \
  -keyout leaf-no-oid.key -out leaf-no-oid.csr -subj '/CN=DishFilm Test Leaf No OID'
$OPENSSL x509 -req -in leaf-no-oid.csr -CA intermediate.pem -CAkey intermediate.key -CAcreateserial \
  -out leaf-no-oid.pem -days 3650 -extfile leaf-no-oid.ext

$OPENSSL x509 -req -in leaf.csr -CA intermediate-no-oid.pem -CAkey intermediate-no-oid.key \
  -CAcreateserial -out leaf-bad-intermediate.pem -days 3650 -extfile leaf.ext

rm -f ./*.csr ./*.srl

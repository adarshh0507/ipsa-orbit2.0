#!/usr/bin/env bash
# Creates the app's signing key (once) and the file that proves the website and the app belong
# together, which removes the browser address bar inside the app.
# Needs keytool (comes with any JDK, including Android Studio's). On Windows, use Git Bash.
set -euo pipefail

cd "$(dirname "$0")/.."
KEYSTORE="${KEYSTORE:-$HOME/ipsa-orbit-release.jks}"   # kept outside the repository on purpose
LINKS="public/.well-known/assetlinks.json"

# Ask once; keytool reads it from the environment, so it never appears in the process list
read -rsp "Key password (6+ characters, remember it): " STORE_PASS; echo
export STORE_PASS

if [[ ! -f "$KEYSTORE" ]]; then
  echo "Creating $KEYSTORE"
  keytool -genkeypair -keystore "$KEYSTORE" -storepass:env STORE_PASS -keypass:env STORE_PASS \
    -alias ipsa-orbit -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=IPSA ORBIT"
fi

listing="$(keytool -list -v -keystore "$KEYSTORE" -storepass:env STORE_PASS -alias ipsa-orbit)"
fingerprint="$(printf '%s\n' "$listing" | grep -oE 'SHA256: [0-9A-F:]+' | head -n1 | cut -d' ' -f2)"
[[ -n "$fingerprint" ]] || { echo "Could not read the fingerprint." >&2; exit 1; }

mkdir -p "$(dirname "$LINKS")"
cat > "$LINKS" <<JSON
[{
  "relation": ["delegate_permission/common.handle_all_urls"],
  "target": {
    "namespace": "android_app",
    "package_name": "com.ipsaorbit.app",
    "sha256_cert_fingerprints": ["$fingerprint"]
  }
}]
JSON

base64 "$KEYSTORE" | tr -d '\r\n' > "$KEYSTORE.base64.txt"

cat <<MSG

Wrote $LINKS (safe to commit).

Now add two secrets in GitHub: Settings > Secrets and variables > Actions
  KEYSTORE_BASE64    the contents of $KEYSTORE.base64.txt
  KEYSTORE_PASSWORD  your password

Back up $KEYSTORE and the password. Never commit them.
MSG

#!/bin/sh
# Install the optional browser recognizer and separate its worker for a restricted page CSP.
set -eu
cd "$(dirname "$0")"
dest="$PWD/public/voice"
mkdir -p "$dest"
export COPYFILE_DISABLE=1
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cd "$tmp"
curl -fsSL --retry 2 https://alphacephei.com/vosk/models/vosk-model-small-cn-0.22.zip -o model.zip
curl -fsSL --retry 2 https://registry.npmjs.org/vosk-browser/-/vosk-browser-0.0.8.tgz -o browser.tgz
python3 - <<'PY'
import hashlib,pathlib
for name, expected in [('model.zip','3af8b0e7e0f835ae9d414ce5df580237a3cfb08d586c9fbbb0f7ff29ad5b14ba'),('browser.tgz','fd16fc7e64c935d7a79cf07c8f67d84232b6485376a59144af8a234979a9a4b4')]:
 if hashlib.sha256(pathlib.Path(name).read_bytes()).hexdigest()!=expected:raise SystemExit('下载内容校验失败')
PY
unzip -q model.zip
mv vosk-model-small-cn-0.22 model
tar czf cn-model.tar.gz model
tar xzf browser.tgz package/dist/vosk.js
python3 - <<'PY'
import re,base64,pathlib
s=pathlib.Path('package/dist/vosk.js').read_text()
m=re.search("createBase64WorkerFactory\\('([^']+)'[^)]*\\)",s)
pathlib.Path('worker.js').write_bytes(base64.b64decode(m[1]).split(b'\n',1)[1])
pathlib.Path('vosk.js').write_text(s.replace(m[0],"function(options){return new Worker('/voice/worker.js', options)}"))
PY
cp cn-model.tar.gz vosk.js worker.js "$dest/"

#!/bin/sh
# Builds TraderGze.apk from docs/. Needs: aapt2, zipalign, apksigner, dalvik-exchange (Ubuntu packages), a JDK, and
# ANDROID_JAR = org.robolectric:android-all:14-robolectric-10818077 (Maven Central). The signing key is NEVER in this repo: KEYSTORE and KEYPASS point to it.
set -e; cd "$(dirname "$0")"; : "${ANDROID_JAR:?}" "${KEYSTORE:?}" "${KEYPASS:?}"; O=$(mktemp -d); mkdir -p "$O/assets" "$O/gen" "$O/cls"
cp ../docs/index.html ../docs/icon.png ../docs/manifest.json "$O/assets/"
aapt2 compile --dir res -o "$O/res.zip"
aapt2 link -I "$ANDROID_JAR" --manifest AndroidManifest.xml -A "$O/assets" --java "$O/gen" -o "$O/a.apk" "$O/res.zip"
javac -nowarn --release 8 -cp "$ANDROID_JAR" -d "$O/cls" $(find src "$O/gen" -name '*.java')
dalvik-exchange --dex --min-sdk-version=26 --output="$O/classes.dex" "$O/cls"
(cd "$O" && zip -q a.apk classes.dex); zipalign -f 4 "$O/a.apk" "$O/b.apk"
apksigner sign --ks "$KEYSTORE" --ks-pass env:KEYPASS --out "${1:-TraderGze.apk}" "$O/b.apk"; apksigner verify --print-certs "${1:-TraderGze.apk}"

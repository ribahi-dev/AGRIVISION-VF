#!/usr/bin/env bash
# Installe l'APK sur le téléphone branché (ou l'émulateur) et joue les trois parcours.
# Usage : bash essai.sh application.apk feuille.jpg
set -euo pipefail
apk=$(realpath "$1") photo=$(realpath "$2")
cd "$(dirname "$0")"
mkdir -p captures
debut=$(mktemp)
fin() {
  adb logcat -d -s ReactNativeJS:V AndroidRuntime:E > captures/journal.txt || true
  # Maestro range ses images dans son propre dossier.
  find "$HOME/.maestro/tests" -name '*.png' -newer "$debut" -exec cp {} captures/ \; || true
}
trap fin EXIT

# Un avertissement du système (« … ne répond pas ») cacherait l'application.
adb shell settings put global hide_error_dialogs 1
adb install -r "$apk"
adb push "$photo" /sdcard/Pictures/feuille.jpg
adb shell am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Pictures/feuille.jpg
adb emu geo fix -7.5898 33.5731 || true

maestro test -e EMAIL="essai$(date +%s)@exemple.ma" 1-connecte.yaml
adb shell cmd connectivity airplane-mode enable
maestro test 2-sans-reseau.yaml
adb shell cmd connectivity airplane-mode disable
sleep 10
# Dernier parcours avec les animations, comme sur la plupart des téléphones.
for a in window_animation_scale transition_animation_scale animator_duration_scale; do
  adb shell settings put global $a 1
done
maestro test 3-retour-reseau.yaml

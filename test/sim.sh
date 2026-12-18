#!/bin/sh
# Minimal layout check in the SDK preview, on the Revised skin, against the stock baseline.
# Starts the preview from the skin project ($REVISED_SKIN, default ../cmu-re-skin-revised, built:
# its dist/ holds the skin package), installs the test widgets (test/widgets) and this layout
# from a fake USB stick, then drives Home with knob keys and reads the page through
# `revised-sdk preview eval`. Every check prints PASS or FAIL; exits 1 if any failed.
# Usage, from the project directory, after `revised-sdk build`: sh test/sim.sh
# Running it means accepting the Opera 12.10 EULA on this machine (--accept-opera-license).
# REVISED_SDK / REVISED_ENGINE: the SDK binary and the container engine (default: on PATH, podman).
set -u
sdk=${REVISED_SDK:-revised-sdk}
engine=${REVISED_ENGINE:-podman}
skin=${REVISED_SKIN:-../cmu-re-skin-revised}
box=revised-sdk-preview
usb=/tmp/mnt/sda1   # the daemon scans <usb root>/sd*/ for packages
ver=$(sed -n 's/^version: //p' mod.yaml)
shots=$(pwd)/.revised
failed=0

die() { echo "FAIL: $*"; exit 1; }
pass() { echo "PASS: $1"; }
fail() { echo "FAIL: $1${2:+ ($2)}"; failed=1; }
check() { if [ "$2" = "$3" ]; then pass "$1"; else fail "$1" "got $2, want $3"; fi; }
inbox() { "$engine" exec "$box" "$@"; }
store() { inbox node /opt/revised/preview/wsclient.js 2777 "{\"control\":\"store\",$1}" "$2"; }

# page helpers, defined again before every expression (a restarted HMI forgets them)
P='var R = document.querySelector(".MainMenuCtrlLayoutRoot"), mn = R && R.firstChild;
function part(i) { return mn ? mn.childNodes[i] : null; }
function icons() { return mn ? Array.prototype.slice.call(mn.childNodes, 3, 8) : []; }
/* the focused icon = the one whose frame colour differs from the others */
function foc() {
  var c = icons().map(function (t) { return getComputedStyle(t, null).borderTopColor; }), i;
  for (i = 0; i < 5; i++) if (c[i] !== c[(i + 1) % 5] && c[i] !== c[(i + 2) % 5]) return i;
  return -1;
}
function key(k) {
  var t = document.activeElement || document.body, ty = ["keydown", "keyup"], i, e;
  for (i = 0; i < 2; i++) { e = document.createEvent("Events"); e.initEvent(ty[i], true, true); e.keyCode = k; e.which = k; t.dispatchEvent(e); }
}
function mouse(type, x, y) {
  var e = document.createEvent("MouseEvents");
  e.initMouseEvent(type, true, true, window, 1, x, y, x, y, false, false, false, false, 0, null);
  (document.elementFromPoint(x, y) || document.body).dispatchEvent(e);
}
function tap(i) { var r = icons()[i].getBoundingClientRect(), x = Math.round(r.left + r.width / 2), y = Math.round(r.top + r.height / 2);
  mouse("mousedown", x, y); mouse("mouseup", x, y); }
'
J() { "$sdk" preview eval "$P
$1" 2>/dev/null; }
# keys: 77 cw, 78 ccw, 13 press
K() { J "key($1); 0" >/dev/null; sleep "${2:-0.5}"; }
until_js() {
  end=$(( $(date +%s) + ${2:-10} ))
  until [ "$(J "$1")" = true ]; do
    [ "$(date +%s)" -lt "$end" ] || return 1
    sleep 0.5
  done
}
home() { "$sdk" preview key home >/dev/null 2>&1; until_js 'framework.getCurrCtxtId() === "HomeScreen" && !!mn' 30; }
restart_hmi() {
  "$sdk" preview key home >/dev/null 2>&1
  inbox /opt/revised/preview/opera.sh restart || die "opera.sh restart"
  until_js 'framework.getCurrCtxtId() === "HomeScreen"' 60 || die "the HMI did not come back after the restart"
}
install_usb() {   # <rvp> <package name>
  inbox mkdir -p $usb
  "$engine" cp "$1" "$box:$usb/"
  store '"action":"usb-scan"' '"t":"usb"' | grep -q "\"name\":\"$2\"" || die "usb scan does not list $2"
  r=$(store "\"action\":\"install-usb\",\"value\":{\"path\":\"$usb/$(basename "$1")\",\"unsigned\":true}" '"op":"install-usb"')
  case $r in *'"ok":true'*) ;; *) die "install $2: $r" ;; esac
}
uninstall() {
  r=$(store "\"action\":\"uninstall\",\"value\":{\"name\":\"$1\"}" '"op":"uninstall"')
  case $r in *'"ok":true'*) ;; *) fail "uninstall $1" "$r" ;; esac
}

[ -f "dist/cmu-re-home-minimal-$ver.rvp" ] || die "run revised-sdk build first"
(cd test/widgets && "$sdk" build --json >/dev/null) || die "build the test widgets"
skin=$(cd "$skin" && pwd) || die "no skin project at $skin"
mkdir -p "$shots"
(cd "$skin" && "$sdk" preview up --accept-opera-license --stock --json >/dev/null) || die "preview up from $skin"
trap '(cd "$skin" && "$sdk" preview down >/dev/null 2>&1) || true' EXIT
install_usb test/widgets/dist/cmu-re-test-minimal-widgets-0.1.0.rvp cmu-re-test-minimal-widgets
install_usb "dist/cmu-re-home-minimal-$ver.rvp" cmu-re-home-minimal
restart_hmi
until_js '!!mn && icons().length === 5' 20 || die "the layout did not mount"
pass minimal_mounts

check focus_starts_on_communication "$(J 'foc()')" 2
check clock_shows_time "$(J '/^[0-9][0-9]:[0-9][0-9]$/.test(part(0).textContent)')" true
until_js 'part(2).textContent.indexOf("Radio One") >= 0 && getComputedStyle(part(2), null).display !== "none"' 10   && pass now_playing_line || fail now_playing_line "$(J 'part(2).textContent')"
check name_under_icons "$(J 'part(8).textContent.length > 0')" true
# the SDK writes shots inside the previewed project (the skin): take it there, move it here
"$sdk" preview shot .revised/home-minimal.png --json >/dev/null && mv "$skin/.revised/home-minimal.png" "$shots/minimal.png" || fail shot

check status_clock_hidden "$(J 'document.querySelector(".StatusBarCtrlClock").style.opacity === "0"')" true
K 77; check knob_cw "$(J 'foc()')" 3
check glyph_follows_focus "$(J 'icons().map(function (t) { return t.getElementsByTagName("svg")[0].getAttribute("stroke"); }).join()')" "#777777,#777777,#777777,#FFFFFF,#777777"
K 78; K 78; K 78; check knob_ccw_wraps "$(J 'foc()')" 0
K 78; check knob_wraps_to_last "$(J 'foc()')" 4

# tap another icon: it is focused at once and opens a moment later; Home again keeps the focus
check tap_focuses_first "$(J 'tap(1); foc() + "/" + framework.getCurrCtxtId()')" 1/HomeScreen
until_js 'framework.getCurrCtxtId() !== "HomeScreen"' 10 && pass tap_then_opens || fail tap_then_opens "still on Home"
check status_clock_back_in_app "$(J 'document.querySelector(".StatusBarCtrlClock").style.opacity !== "0"')" true
home || fail home_again "the layout did not come back"
check focus_kept_after_app "$(J 'foc()')" 1

uninstall cmu-re-home-minimal
restart_hmi
check drum_back_after_removal "$(J '!mn && !!document.querySelector("[class*=MainMenuCtrl]")')" true
uninstall cmu-re-test-minimal-widgets

[ $failed = 0 ] && echo "minimal sim PASS (screenshot: $shots/minimal.png)" || { echo "minimal sim FAIL"; exit 1; }

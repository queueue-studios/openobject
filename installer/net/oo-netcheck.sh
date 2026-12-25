#!/bin/sh
# OpenObject Wi-Fi watchdog (HANDOFF §3, §20): re-up Wi-Fi only when the frame has lost its
# network. The installed frame's Wi-Fi is brought up once at boot by ifupdown (allow-hotplug +
# wpa_supplicant), which does NOT retry: a cold boot where the radio or the access point isn't
# ready in time can leave the frame display-but-no-network until a manual power-cycle. A systemd
# timer runs this every ~30s; it acts ONLY when there is already no connectivity, so it can never
# disturb a working connection (or an SSH session): there is nothing to disturb when it fires.
#
# When it does fire it escalates: re-up the link first, and if that does not revive it (a wedged
# radio does not always reset that way), it forces Wi-Fi power-save off and reloads the Wi-Fi driver,
# which resets the radio the way a reboot would, without rebooting the frame. (Power-save left on is
# the usual root cause of the drop in the first place; the installer disables it, this is the belt.)
#
# The re-up itself depends on WHO owns the radio, and both cases exist in the field. A frame installed
# by install.sh is on ifupdown (its NetworkManager handoff could never succeed, see nm-handoff.sh), so
# ifdown/ifup is right there. A frame that has been through nm-handoff.sh is on NetworkManager, where
# ifdown/ifup does nothing useful and the driver reload would yank the radio out from under NM. So
# check who manages the device and use that stack's own commands.
#
# A second fault looks nothing like a lost network, and the gateway test alone never sees it: on some
# mesh Wi-Fi systems the frame stays joined, the router keeps answering it, and yet no other device on
# the network can reach it, or only some can (HANDOFF §20, 2026-12-25). So once the router answers, the
# frame also tries every device it has talked to before, which by itself has brought a cut-off device
# back. If the router answers and none of those do, it rejoins Wi-Fi, at most once per backoff window,
# because an empty house looks the same from here and a rejoin must not become a habit. It logs which
# step brought the other devices back.
#
# Device-agnostic on purpose: it finds the wireless interface itself, so it also serves the next
# owner's hardware, not just this frame's wlp0s20f3.
set -u

log() { logger -t openobject-netcheck "$*" 2>/dev/null || true; }

# The wireless interface, discovered generically (sysfs marks Wi-Fi devices with phy80211).
wifi_dev=""
for d in /sys/class/net/*; do
  if [ -e "$d/phy80211" ] || [ -e "$d/wireless" ]; then
    wifi_dev=$(basename "$d")
    break
  fi
done
[ -n "$wifi_dev" ] || exit 0   # no Wi-Fi device (e.g. an Ethernet-only frame): nothing to watch

# Is NetworkManager the one managing this radio? (Only true after nm-handoff.sh has run.)
nm_managed() {
  command -v nmcli >/dev/null 2>&1 || return 1
  state=$(nmcli -t -f DEVICE,STATE device status 2>/dev/null | awk -F: -v d="$wifi_dev" '$1==d {print $2; exit}')
  [ -n "$state" ] && [ "$state" != "unmanaged" ] && [ "$state" != "unavailable" ]
}

# Bring the link back up using whichever stack owns it.
bring_up() {
  if nm_managed; then
    nmcli device disconnect "$wifi_dev" >/dev/null 2>&1 || true
    nmcli connection up openobject-wifi >/dev/null 2>&1 \
      || nmcli device connect "$wifi_dev" >/dev/null 2>&1 \
      || log "nmcli could not bring $wifi_dev back up"
  else
    ifdown --force "$wifi_dev" >/dev/null 2>&1
    ifup "$wifi_dev" >/dev/null 2>&1 || log "ifup $wifi_dev failed"
  fi
}

online() {
  # Down if there is no default route, or the default gateway does not answer.
  gw=$(ip route show default 2>/dev/null | awk '/default/ {print $3; exit}')
  [ -n "$gw" ] || return 1
  ping -c 1 -W 2 "$gw" >/dev/null 2>&1
}

# Setup mode owns the radio deliberately (HANDOFF §11): the frame is hosting its own Wi-Fi network so
# the owner can hand it new credentials, which means there is no default route BY DESIGN. Without this
# the watchdog would read that as a fault and start tearing the link down every 30s, fighting the very
# mode the owner is standing in front of. oo-setup-mode.sh handles its own retries.
[ -e /run/openobject/setup-mode ] && exit 0

# --- Cut off behind a router that still answers (HANDOFF §20, 2026-12-25) ---------------------------
# Runtime notes, lost on reboot by design: the devices the frame knows, and the rejoin backoff.
run_dir=/run/openobject
peers_file=$run_dir/netcheck-peers
cutoff_file=$run_dir/netcheck-cutoff

# Try EVERY device the frame knows, all at once: the ones remembered from earlier runs, plus anything
# in the kernel's neighbour table (devices that have talked to the frame). The router is excluded, it
# is the thing that keeps answering.
#
# Every one, not just the first to answer, because the fault can be partial (HANDOFF §20, 2026-12-25,
# second entry): one computer reached the frame while another computer and an Apple TV on the same
# network could not, and a single ping from the frame toward a cut-off device brought the frame back
# for them. Stopping at the first answer read that state as healthy and left the others cut off. So
# the asking is the repair as much as the test: each run the frame reaches out to everything it knows.
# The pings run side by side, so the whole round takes about two seconds however long the list is.
#
# Devices that do not answer stay on the remembered list (they may be the cut-off ones, or simply
# asleep), behind the ones that did, up to max_peers.
# Returns 0 = at least one device answered, 1 = none did, 2 = there is nobody to ask (nothing known).
max_peers=24
reach_peer() {
  gw=$(ip route show default 2>/dev/null | awk '/default/ {print $3; exit}')
  cands=$( { ip -4 neigh show dev "$wifi_dev" 2>/dev/null | awk '/lladdr/ {print $1}'
             cat "$peers_file" 2>/dev/null
           } | awk -v gw="$gw" '$0 != "" && $0 != gw && !seen[$0]++' | head -n "$max_peers" )
  [ -n "$cands" ] || return 2
  answered=$( for p in $cands; do
                ( ping -c 1 -W 2 "$p" >/dev/null 2>&1 && echo "$p" ) &
              done
              wait )
  mkdir -p "$run_dir" 2>/dev/null || true
  { echo "$answered"; echo "$cands"; } | awk '$0 != "" && !seen[$0]++' | head -n "$max_peers" > "$peers_file.tmp" 2>/dev/null \
    && mv "$peers_file.tmp" "$peers_file" 2>/dev/null
  [ -n "$answered" ]
}

# Called only while the router answers. Quiet and cheap in the normal case: one ping per known device.
peer_check() {
  reach_peer; r=$?
  [ "$r" -eq 2 ] && return 0
  if [ "$r" -eq 0 ]; then rm -f "$cutoff_file" 2>/dev/null; return 0; fi

  # Nobody answered. Backoff first, so a house with nobody home costs one short round of pings per
  # run and nothing more: the first rejoin is immediate, then 30 min, 1 h, 2 h, 4 h, then every 6 h.
  now=$(date +%s); last=0; n=0
  [ -r "$cutoff_file" ] && read -r last n < "$cutoff_file"
  case "$last" in ''|*[!0-9]*) last=0 ;; esac
  case "$n"    in ''|*[!0-9]*) n=0 ;; esac
  if [ "$n" -gt 0 ]; then
    wait_s=1800; i=1
    while [ "$i" -lt "$n" ] && [ "$wait_s" -lt 21600 ]; do wait_s=$((wait_s * 2)); i=$((i + 1)); done
    [ "$wait_s" -gt 21600 ] && wait_s=21600
    [ $((now - last)) -lt "$wait_s" ] && return 0
  fi

  # Ask once more before acting: a single miss is ordinary, and the asking itself has twice coincided
  # with the network letting the frame back in, so record it if that is all it took.
  sleep 10
  if reach_peer; then
    log "the router answered but no other device did; they answered again after the frame tried to reach them"
    rm -f "$cutoff_file" 2>/dev/null
    return 0
  fi

  log "the router answers but no other device does: rejoining Wi-Fi via $wifi_dev"
  bring_up
  iw dev "$wifi_dev" set power_save off >/dev/null 2>&1 || true
  sleep 8
  if reach_peer; then
    log "rejoining Wi-Fi brought the other devices back"
    rm -f "$cutoff_file" 2>/dev/null
  else
    mkdir -p "$run_dir" 2>/dev/null || true
    echo "$now $((n + 1))" > "$cutoff_file" 2>/dev/null
    log "still no answer from any other device after rejoining; they may simply be away or asleep (will try again later)"
  fi
}

# Hysteresis: ignore a momentary blip, acting only if two checks ~5s apart both fail.
if online; then peer_check; exit 0; fi
sleep 5
if online; then peer_check; exit 0; fi

if nm_managed; then owner="NetworkManager"; else owner="ifupdown"; fi
log "no LAN connectivity via $wifi_dev, re-upping Wi-Fi (managed by $owner)"
bring_up
# Keep the radio awake after the bring-up. An idle Wi-Fi power-save (iwlwifi on the XXL) is the usual
# cause of these drops, of both the silent mDNS-discovery drop and a full disconnect. Best-effort.
iw dev "$wifi_dev" set power_save off >/dev/null 2>&1 || true

# A plain ifdown/ifup does not always revive a wedged Wi-Fi driver (bench-seen on the XXL's iwlwifi:
# the radio stayed dark until a reboot). If we are still offline a few seconds later, reload the
# driver, which resets the radio the way a reboot would, then bring the link back up. This is what
# turns a stuck frame back on without someone walking to the wall.
sleep 8
online && exit 0
drv=$(basename "$(readlink -f "/sys/class/net/$wifi_dev/device/driver" 2>/dev/null)" 2>/dev/null || echo '')
if [ -n "$drv" ]; then
  log "still offline after ifup; reloading Wi-Fi driver ($drv)"
  for up in iwlmvm iwldvm; do modprobe -r "$up" >/dev/null 2>&1 || true; done  # Intel opmode above iwlwifi
  modprobe -r "$drv" >/dev/null 2>&1 || true
  sleep 2
  modprobe "$drv"  >/dev/null 2>&1 || true
  sleep 3
  bring_up
  iw dev "$wifi_dev" set power_save off >/dev/null 2>&1 || true
fi

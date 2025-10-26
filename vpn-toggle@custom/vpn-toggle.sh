#!/bin/bash

# VPN Toggle Helper Script
# This script accepts the config path as an argument

case "$1" in
  start)
    if [ -z "$2" ]; then
      echo "Error: Config path required"
      exit 1
    fi
    
    if [ ! -f "$2" ]; then
      echo "Error: Config file not found: $2"
      exit 1
    fi
    
    /usr/sbin/openvpn --config "$2"
    ;;
  stop)
    killall -9 openvpn 2>/dev/null
    sleep 1
    pkill -9 -f "openvpn --config" 2>/dev/null
    ;;
  *)
    echo "Usage: $0 {start|stop} [config-path]"
    exit 1
    ;;
esac
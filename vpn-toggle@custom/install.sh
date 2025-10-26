#!/bin/bash

EXTENSION_UUID="vpn-toggle@custom"
EXTENSION_DIR="$HOME/.local/share/gnome-shell/extensions/$EXTENSION_UUID"

echo "Installing VPN Toggle Extension..."

# Create directory
mkdir -p "$EXTENSION_DIR/schemas"

# Copy files
cp extension.js "$EXTENSION_DIR/"
cp metadata.json "$EXTENSION_DIR/"
cp prefs.js "$EXTENSION_DIR/"
cp schemas/org.gnome.shell.extensions.vpn-toggle.gschema.xml "$EXTENSION_DIR/schemas/"

# Compile schemas
glib-compile-schemas "$EXTENSION_DIR/schemas/"

echo "Extension files installed!"
echo ""
echo "Next steps:"
echo "1. Install helper script: sudo cp vpn-toggle.sh /usr/local/bin/ && sudo chmod 755 /usr/local/bin/vpn-toggle.sh"
echo "2. Configure sudo: sudo visudo -f /etc/sudoers.d/vpn-nopasswd"
echo "3. Enable extension: gnome-extensions enable $EXTENSION_UUID"
echo "4. Configure VPN path in extension settings"
```

---

## Directory Structure

Your final extension folder should look like:
```
vpn-toggle@custom/
├── extension.js
├── prefs.js
├── metadata.json
├── README.md
├── install.sh
├── vpn-toggle.sh (helper script)
└── schemas/
    └── org.gnome.shell.extensions.vpn-toggle.gschema.xml
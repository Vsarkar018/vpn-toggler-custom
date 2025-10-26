# VPN Toggle Extension for GNOME Shell

Toggle OpenVPN connections directly from GNOME Quick Settings with a system tray indicator.

## Features

- One-click VPN connect/disconnect
- System tray indicator with status colors
- Configurable VPN config path via settings
- No password prompts (after setup)
- Real tunnel status detection
- Easy debugging via tmux

## Installation

### 1. Install the Extension

```bash
# Create extension directory
mkdir -p ~/.local/share/gnome-shell/extensions/vpn-toggle@custom

# Copy all files to the directory
cp -r * ~/.local/share/gnome-shell/extensions/vpn-toggle@custom/

# Compile schemas
glib-compile-schemas ~/.local/share/gnome-shell/extensions/vpn-toggle@custom/schemas/
```

### 2. Install Helper Script

Create `/usr/local/bin/vpn-toggle.sh`:

```bash
sudo nano /usr/local/bin/vpn-toggle.sh
```

Paste the script content (see File 5 above), then:

```bash
sudo chmod 755 /usr/local/bin/vpn-toggle.sh
```

### 3. Configure Passwordless Sudo

```bash
sudo visudo -f /etc/sudoers.d/vpn-nopasswd
```

Add (replace `USERNAME` with your username):

```
USERNAME ALL=(ALL) NOPASSWD: /usr/local/bin/vpn-toggle.sh
```

### 4. Enable Extension

```bash
gnome-extensions enable vpn-toggle@custom
```

Or use GNOME Extensions app.

### 5. Configure VPN Path

- Open Extension Settings (in GNOME Extensions app or Settings → Extensions)
- Set the path to your OpenVPN config file
- Click the VPN toggle to connect!

## Usage

- **Connect/Disconnect**: Click the VPN toggle in Quick Settings
- **View Status**: Check the system tray indicator (green = connected, gray = disconnected)
- **Debug**: Right-click the tray indicator to view live OpenVPN logs in tmux

## Transferring to Another System

1. Copy the extension folder
2. Install helper script and configure sudo (steps 2-3 above)
3. Set your VPN config path in settings

## Requirements

- GNOME Shell 46
- OpenVPN
- tmux
- sudo access

## Troubleshooting

- **"Config file not found"**: Check the path in settings
- **VPN won't connect**: Check logs with `tmux attach -t vpn-session`
- **Permission denied**: Verify sudo configuration

## License

MIT

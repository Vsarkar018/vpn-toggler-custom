/*
 * VPN Toggle Quick Setting Extension for GNOME Shell 46
 * With System Indicator in Panel
 */

import Gio from "gi://Gio";
import GLib from "gi://GLib";
import GObject from "gi://GObject";
import St from "gi://St";

import * as Main from "resource:///org/gnome/shell/ui/main.js";
import * as PanelMenu from "resource:///org/gnome/shell/ui/panelMenu.js";
import { QuickToggle } from "resource:///org/gnome/shell/ui/quickSettings.js";
import { Extension } from "resource:///org/gnome/shell/extensions/extension.js";

// The VPN Toggle Button (for Quick Settings)
const VPNToggle = GObject.registerClass(
  class VPNToggle extends QuickToggle {
    _init(extension) {
      super._init({
        title: "VPN",
        iconName: "network-vpn-symbolic",
        toggleMode: true,
      });

      this._extension = extension;

      // Connect to the clicked signal
      this.connect("clicked", () => this._onToggle());

      // Initialize state flags
      this._isConnecting = false;
      this._isDisconnecting = false;

      // Initial status update
      this._updateStatus();
    }

    _isVPNRunning() {
      try {
        const [res, stdout, stderr, exit_status] = GLib.spawn_command_line_sync(
          'pgrep -f "openvpn --config /home/vsarkar018/Downloads/client.ovpn"',
        );
        // pgrep returns exit status 0 if process found, 1 if not found
        return exit_status === 0;
      } catch (e) {
        logError(e, "Error checking VPN status");
        return false;
      }
    }

    _updateStatus() {
      const isRunning = this._isVPNRunning();
      this.checked = isRunning;

      // Update icon based on connection status
      if (isRunning) {
        this.iconName = "network-vpn-lock-symbolic"; // Lock icon for connected
      } else {
        this.iconName = "network-vpn-symbolic"; // Regular VPN icon for disconnected
      }

      // If we're in connecting state and VPN is now running, clear the flag
      if (this._isConnecting && isRunning) {
        this._isConnecting = false;
      }

      // Show appropriate subtitle
      if (this._isConnecting) {
        this.subtitle = "Connecting...";
      } else if (this._isDisconnecting) {
        this.subtitle = "Disconnecting...";
      } else {
        this.subtitle = isRunning ? "Connected" : "Disconnected";
      }

      // Update the panel indicator
      if (this._extension && this._extension._panelIndicator) {
        this._extension._panelIndicator._updateIcon();
      }
    }

    _onToggle() {
      // Prevent multiple clicks while connecting/disconnecting
      if (this._isConnecting || this._isDisconnecting) {
        this._updateStatus(); // Revert button state
        return;
      }

      // Get current actual VPN state (not button state)
      const isCurrentlyRunning = this._isVPNRunning();
      const shouldConnect = !isCurrentlyRunning;

      if (shouldConnect) {
        this._isConnecting = true;
        this.subtitle = "Connecting...";
      } else {
        this._isDisconnecting = true;
        this.subtitle = "Disconnecting...";
      }

      const command = shouldConnect
        ? "pkexec openvpn --config /home/vsarkar018/Downloads/client.ovpn --daemon --log /tmp/vpn.log"
        : "pkexec killall openvpn";

      try {
        GLib.spawn_command_line_async(command);

        // Poll for status changes more frequently during connection
        let checkCount = 0;
        const maxChecks = shouldConnect ? 30 : 10; // 30 seconds for connect, 10 for disconnect

        const checkInterval = GLib.timeout_add_seconds(
          GLib.PRIORITY_DEFAULT,
          1,
          () => {
            checkCount++;
            const currentState = this._isVPNRunning();

            // Check if the desired state has been reached
            if (
              (shouldConnect && currentState) ||
              (!shouldConnect && !currentState)
            ) {
              // Success! Clear flags and update
              this._isConnecting = false;
              this._isDisconnecting = false;
              this._updateStatus();
              return GLib.SOURCE_REMOVE; // Stop checking
            }

            // Keep checking until max attempts
            if (checkCount >= maxChecks) {
              // Timeout - clear flags and update
              this._isConnecting = false;
              this._isDisconnecting = false;
              this._updateStatus();
              console.log("VPN toggle timeout - check /tmp/vpn.log for errors");
              return GLib.SOURCE_REMOVE;
            }

            return GLib.SOURCE_CONTINUE; // Keep checking
          },
        );
      } catch (e) {
        logError(e, "Error executing VPN command");
        // Clear flags and revert
        this._isConnecting = false;
        this._isDisconnecting = false;
        this._updateStatus();
      }
    }

    destroy() {
      super.destroy();
    }
  },
);

// Panel Indicator (shows in system tray)
const VPNIndicator = GObject.registerClass(
  class VPNIndicator extends PanelMenu.Button {
    _init(extension) {
      super._init(0.0, "VPN Indicator", false);

      this._extension = extension;

      // Create icon for the panel
      this._icon = new St.Icon({
        icon_name: "network-vpn-symbolic",
        style_class: "system-status-icon",
      });

      this.add_child(this._icon);

      // Click to open Quick Settings
      this.connect("button-press-event", () => {
        Main.panel.statusArea.quickSettings.menu.toggle();
        return true;
      });

      this._updateIcon();
    }

    _isVPNRunning() {
      try {
        const [res, stdout, stderr, exit_status] = GLib.spawn_command_line_sync(
          'pgrep -f "openvpn --config /home/vsarkar018/Downloads/client.ovpn"',
        );
        return exit_status === 0;
      } catch (e) {
        return false;
      }
    }

    _updateIcon() {
      const isRunning = this._isVPNRunning();

      if (isRunning) {
        this._icon.icon_name = "network-vpn-lock-symbolic";
        // Add green color for connected state
        this._icon.style = "color: #30d158;"; // Green color
      } else {
        this._icon.icon_name = "network-vpn-symbolic";
        this._icon.style = "color: #8e8e93;"; // Gray color
      }
    }

    destroy() {
      super.destroy();
    }
  },
);

// Main Extension Class
export default class VPNToggleExtension extends Extension {
  constructor(metadata) {
    super(metadata);
    this._indicator = null;
    this._panelIndicator = null;
    this._updateInterval = null;
  }

  enable() {
    // Create the Quick Settings toggle
    this._indicator = new VPNToggle(this);

    // Add it to Quick Settings menu
    Main.panel.statusArea.quickSettings.menu.addItem(this._indicator);

    // Create the panel indicator
    this._panelIndicator = new VPNIndicator(this);

    // Add to panel (next to system indicators)
    Main.panel.addToStatusArea(
      "vpn-indicator",
      this._panelIndicator,
      0,
      "right",
    );

    // Periodic status updates every 5 seconds
    this._updateInterval = GLib.timeout_add_seconds(
      GLib.PRIORITY_DEFAULT,
      5,
      () => {
        this._indicator._updateStatus();
        return GLib.SOURCE_CONTINUE;
      },
    );

    console.log("VPN Toggle Extension Enabled");
  }

  disable() {
    // Remove the periodic update
    if (this._updateInterval) {
      GLib.Source.remove(this._updateInterval);
      this._updateInterval = null;
    }

    // Destroy and remove the Quick Settings toggle
    if (this._indicator) {
      this._indicator.destroy();
      this._indicator = null;
    }

    // Destroy and remove the panel indicator
    if (this._panelIndicator) {
      this._panelIndicator.destroy();
      this._panelIndicator = null;
    }

    console.log("VPN Toggle Extension Disabled");
  }
}

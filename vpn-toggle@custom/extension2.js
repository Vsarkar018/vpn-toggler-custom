/*
 * VPN Toggle Quick Setting Extension for GNOME Shell 46
 * With System Indicator in Panel - Using tmux instead of daemon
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
      this._tmuxSessionName = "vpn-session";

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
        // Primary check: is openvpn process actually running?
        const [res, stdout, stderr, exit_status] = GLib.spawn_command_line_sync(
          'pgrep -f "openvpn --config /home/vsarkar018/Downloads/client.ovpn"',
        );
        return exit_status === 0;
      } catch (e) {
        logError(e, "Error checking VPN status");
        return false;
      }
    }

    _isTmuxSessionActive() {
      try {
        const [res, stdout, stderr, exit_status] = GLib.spawn_command_line_sync(
          `tmux has-session -t ${this._tmuxSessionName} 2>/dev/null`,
        );
        return exit_status === 0;
      } catch (e) {
        return false;
      }
    }

    _updateStatus() {
      const isRunning = this._isVPNRunning();
      const tmuxActive = this._isTmuxSessionActive();

      // Don't update checked state if we're in the middle of an operation
      if (!this._isConnecting && !this._isDisconnecting) {
        this.checked = isRunning;
      }

      // Update icon based on connection status
      if (isRunning) {
        this.iconName = "network-vpn-lock-symbolic";
      } else {
        this.iconName = "network-vpn-symbolic";
      }

      // If we're in connecting state and VPN is now running, clear the flag
      if (this._isConnecting && isRunning) {
        this._isConnecting = false;
        this.checked = true;
      }

      // If we're in disconnecting state and VPN is now stopped, clear the flag
      if (this._isDisconnecting && !isRunning) {
        this._isDisconnecting = false;
        this.checked = false;
      }

      // Show appropriate subtitle
      if (this._isConnecting) {
        // If tmux session exists but openvpn not running yet, we're waiting for password
        if (tmuxActive && !isRunning) {
          this.subtitle = "Waiting for password...";
        } else {
          this.subtitle = "Connecting...";
        }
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
      // Get CURRENT actual VPN state before any toggle happens
      const isCurrentlyRunning = this._isVPNRunning();

      // Prevent multiple clicks while connecting/disconnecting
      if (this._isConnecting || this._isDisconnecting) {
        // Revert the button to current actual state
        this.checked = isCurrentlyRunning;
        return;
      }

      const shouldConnect = !isCurrentlyRunning;

      // Set the button to the CURRENT state (not the target state)
      // This prevents the visual toggle until VPN actually changes
      this.checked = isCurrentlyRunning;

      if (shouldConnect) {
        this._isConnecting = true;
        this.subtitle = "Connecting...";
      } else {
        this._isDisconnecting = true;
        this.subtitle = "Disconnecting...";
      }

      let command;
      if (shouldConnect) {
        // Start VPN in a new tmux session using the wrapper script
        command = `bash -c 'tmux new-session -d -s ${this._tmuxSessionName} "sudo /usr/local/bin/vpn-toggle.sh start"'`;
      } else {
        // Kill openvpn using wrapper script, wait, then clean up tmux session
        command = `bash -c 'sudo /usr/local/bin/vpn-toggle.sh stop && sleep 1 && tmux kill-session -t ${this._tmuxSessionName} 2>/dev/null || true'`;
      }

      try {
        GLib.spawn_command_line_async(command);

        let checkCount = 0;
        const maxChecks = shouldConnect ? 60 : 15; // More time for disconnect too

        const checkInterval = GLib.timeout_add(
          GLib.PRIORITY_DEFAULT,
          500, // Check every 500ms instead of 1 second for faster response
          () => {
            checkCount++;
            const currentState = this._isVPNRunning();

            console.log(
              `VPN check ${checkCount}: shouldConnect=${shouldConnect}, currentState=${currentState}, isConnecting=${this._isConnecting}, isDisconnecting=${this._isDisconnecting}`,
            );

            // Check if desired state has been reached
            if (
              (shouldConnect && currentState) ||
              (!shouldConnect && !currentState)
            ) {
              this._isConnecting = false;
              this._isDisconnecting = false;
              this._updateStatus();
              console.log(`VPN operation completed successfully`);
              return GLib.SOURCE_REMOVE;
            }

            // Update status periodically during connection
            if (shouldConnect && checkCount % 4 === 0) {
              // Every 2 seconds
              this._updateStatus();
            }

            if (checkCount >= maxChecks * 2) {
              // Multiply by 2 since we check twice per second
              this._isConnecting = false;
              this._isDisconnecting = false;
              this._updateStatus();
              console.log(
                `VPN toggle timeout - attach to tmux session to debug: tmux attach -t ${this._tmuxSessionName}`,
              );
              return GLib.SOURCE_REMOVE;
            }

            return GLib.SOURCE_CONTINUE;
          },
        );
      } catch (e) {
        logError(e, "Error executing VPN command");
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
      this._tmuxSessionName = "vpn-session";

      // Create icon for the panel
      this._icon = new St.Icon({
        icon_name: "network-vpn-symbolic",
        style_class: "system-status-icon",
      });

      this.add_child(this._icon);

      // Left click to open Quick Settings
      this.connect("button-press-event", (actor, event) => {
        const button = event.get_button();
        if (button === 1) {
          // Left click - open Quick Settings
          Main.panel.statusArea.quickSettings.menu.toggle();
          return true;
        } else if (button === 3) {
          // Right click - open tmux session in terminal (for debugging)
          try {
            GLib.spawn_command_line_async(
              `gnome-terminal -- tmux attach -t ${this._tmuxSessionName}`,
            );
          } catch (e) {
            console.log(
              "Could not open tmux session - session might not exist",
            );
          }
          return true;
        }
        return false;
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
        this._icon.style = "color: #30d158;";
      } else {
        this._icon.icon_name = "network-vpn-symbolic";
        this._icon.style = "color: #8e8e93;";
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

    console.log("VPN Toggle Extension Enabled (tmux mode)");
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

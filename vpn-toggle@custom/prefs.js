import Adw from "gi://Adw";
import Gtk from "gi://Gtk";
import Gio from "gi://Gio";
import { ExtensionPreferences } from "resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js";

export default class VPNTogglePreferences extends ExtensionPreferences {
  fillPreferencesWindow(window) {
    const settings = this.getSettings();

    const page = new Adw.PreferencesPage();
    const group = new Adw.PreferencesGroup({
      title: "VPN Configuration",
      description: "Configure your OpenVPN settings",
    });
    page.add(group);

    // VPN Config Path
    const configRow = new Adw.ActionRow({
      title: "VPN Config File Path",
      subtitle: "Full path to your .ovpn file",
    });

    const configEntry = new Gtk.Entry({
      text: settings.get_string("vpn-config-path"),
      hexpand: true,
      valign: Gtk.Align.CENTER,
      placeholder_text: "/home/username/vpn/client.ovpn",
    });

    const fileButton = new Gtk.Button({
      icon_name: "document-open-symbolic",
      valign: Gtk.Align.CENTER,
    });

    fileButton.connect("clicked", () => {
      const dialog = new Gtk.FileChooserDialog({
        title: "Select OpenVPN Config File",
        action: Gtk.FileChooserAction.OPEN,
        transient_for: window,
        modal: true,
      });

      dialog.add_button("Cancel", Gtk.ResponseType.CANCEL);
      dialog.add_button("Open", Gtk.ResponseType.ACCEPT);

      const filter = new Gtk.FileFilter();
      filter.add_pattern("*.ovpn");
      filter.add_pattern("*.conf");
      filter.set_name("OpenVPN Config Files");
      dialog.add_filter(filter);

      dialog.connect("response", (dialog, response) => {
        if (response === Gtk.ResponseType.ACCEPT) {
          const file = dialog.get_file();
          const path = file.get_path();
          configEntry.set_text(path);
          settings.set_string("vpn-config-path", path);
        }
        dialog.destroy();
      });

      dialog.show();
    });

    configEntry.connect("changed", () => {
      settings.set_string("vpn-config-path", configEntry.get_text());
    });

    const box = new Gtk.Box({
      spacing: 6,
      hexpand: true,
    });
    box.append(configEntry);
    box.append(fileButton);

    configRow.add_suffix(box);
    group.add(configRow);

    // Info section
    const infoGroup = new Adw.PreferencesGroup({
      title: "Setup Instructions",
    });
    page.add(infoGroup);

    const infoRow = new Adw.ActionRow({
      title: "First Time Setup Required",
    });

    const infoLabel = new Gtk.Label({
      label:
        "You need to install the helper script and configure sudo.\nRun these commands in terminal:\n\n" +
        "1. Create helper script:\n" +
        "   sudo nano /usr/local/bin/vpn-toggle.sh\n\n" +
        "2. Configure sudo:\n" +
        "   sudo visudo -f /etc/sudoers.d/vpn-nopasswd\n\n" +
        "See the README for detailed instructions.",
      wrap: true,
      xalign: 0,
      margin_top: 12,
      margin_bottom: 12,
    });

    const infoExpander = new Adw.ExpanderRow({
      title: "Show Setup Instructions",
    });
    infoExpander.add_row(infoRow);
    infoRow.set_child(infoLabel);

    infoGroup.add(infoExpander);

    window.add(page);
  }
}

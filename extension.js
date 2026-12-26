import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import St from 'gi://St';

import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';

const KEY = 'screen-keyboard-enabled';

export default class OskToggleExtension extends Extension {
    enable() {
        this._settings = new Gio.Settings({schema_id: 'org.gnome.desktop.a11y.applications'});
        this._enabledByUs = false;
        this._idleId = 0;

        this._button = new PanelMenu.Button(0.5, 'On-screen Keyboard', true);
        this._button.add_child(new St.Icon({
            icon_name: 'input-keyboard-symbolic',
            style_class: 'system-status-icon',
        }));
        const click = new Clutter.ClickGesture();
        click.connect('recognize', () => this._toggle());
        this._button.add_action(click);
        Main.panel.addToStatusArea(this.uuid, this._button);

        Main.keyboard.connectObject('visibility-changed', () => {
            if (!Main.keyboard.visible)
                this._scheduleRestore();
        }, this);
    }

    disable() {
        Main.keyboard.disconnectObject(this);
        if (this._idleId)
            GLib.source_remove(this._idleId);
        this._idleId = 0;
        this._restore();
        this._button.destroy();
        this._button = null;
        this._settings = null;
    }

    _toggle() {
        if (Main.keyboard.visible) {
            Main.keyboard.close();
            return;
        }

        // GNOME only creates its keyboard while this setting is on
        if (!this._settings.get_boolean(KEY)) {
            this._enabledByUs = true;
            this._settings.set_boolean(KEY, true);
        }
        Main.keyboard.open(Main.layoutManager.focusIndex);
    }

    // Deferred: turning the setting off destroys the keyboard, which must not
    // happen while it is still emitting visibility-changed
    _scheduleRestore() {
        if (this._idleId || !this._enabledByUs)
            return;
        this._idleId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 500, () => {
            this._idleId = 0;
            if (!Main.keyboard.visible)
                this._restore();
            return GLib.SOURCE_REMOVE;
        });
    }

    _restore() {
        if (this._enabledByUs)
            this._settings.set_boolean(KEY, false);
        this._enabledByUs = false;
    }
}

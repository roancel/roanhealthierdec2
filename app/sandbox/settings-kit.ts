import { createDialKit, type DialConfig } from "dialkit/vanilla";

export function createSettingsKit<T extends DialConfig>(name: string, controls: T, id: string, defaultCollapsed = false, onAction?: (action: string) => void) {
  const kit = createDialKit(name, {
    ...controls,
    resetToDefaults: { type: "action", label: "Reset to Defaults" },
  }, {
    id,
    defaultCollapsed,
    onAction(action) {
      if (action === "resetToDefaults") kit.resetValues();
      onAction?.(action);
    },
  });
  return kit;
}

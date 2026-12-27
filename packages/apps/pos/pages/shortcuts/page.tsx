import { useMemo, useState } from "react";
import { RotateCcw } from "lucide-react";
import {
  Button,
  SectionPageHeader,
  Switch,
  toast,
} from "xanos/ui";
import {
  getPosShortcutPrefs,
  POS_SHORTCUTS,
  resetPosShortcutPrefs,
  savePosShortcutPrefs,
  type PosShortcutDef,
  type PosShortcutId,
  type PosShortcutPrefs,
} from "../../lib/posShortcuts";

const GROUP_ORDER: PosShortcutDef["group"][] = [
  "Sale & Cart",
  "Search & Customer",
  "Discount & Payment",
  "Quantity",
  "System",
];

export default function PosShortcutsPage() {
  const [prefs, setPrefs] = useState<PosShortcutPrefs>(() =>
    getPosShortcutPrefs(),
  );

  const grouped = useMemo(() => {
    const map = new Map<PosShortcutDef["group"], PosShortcutDef[]>();
    for (const g of GROUP_ORDER) map.set(g, []);
    for (const s of POS_SHORTCUTS) {
      map.get(s.group)?.push(s);
    }
    return map;
  }, []);

  const enabledCount = useMemo(
    () => POS_SHORTCUTS.filter((s) => prefs[s.id]).length,
    [prefs],
  );

  const handleToggle = (id: PosShortcutId, checked: boolean) => {
    const next = savePosShortcutPrefs({ [id]: checked });
    setPrefs(next);
  };

  const handleReset = () => {
    const next = resetPosShortcutPrefs();
    setPrefs(next);
    toast.add({ title: "All shortcuts reset to default.", type: "info" });
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <SectionPageHeader
        title="Keyboard Shortcuts"
        description={`${enabledCount} of ${POS_SHORTCUTS.length} shortcuts enabled on this device.`}
        actions={
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleReset}
          >
            <RotateCcw className="mr-1.5 size-3.5" />
            Reset defaults
          </Button>
        }
      />

      <div className="flex flex-col gap-6">
        {GROUP_ORDER.map((group) => {
          const list = grouped.get(group) ?? [];
          if (list.length === 0) return null;
          return (
            <section key={group} className="flex flex-col gap-2">
              <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {group}
              </h2>
              <div className="divide-y overflow-hidden rounded-xl border bg-card">
                {list.map((s) => {
                  const enabled = Boolean(prefs[s.id]);
                  return (
                    <div
                      key={s.id}
                      className="flex items-center justify-between gap-4 px-5 py-3 transition-colors hover:bg-muted/20"
                    >
                      <div className="min-w-0 flex-1">
                        <div
                          className={`text-sm font-medium ${
                            enabled
                              ? "text-foreground"
                              : "text-muted-foreground"
                          }`}
                        >
                          {s.label}
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {s.description}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-4">
                        <kbd
                          className={`min-w-[68px] rounded-md border px-2 py-1 text-center font-mono text-[11px] font-medium ${
                            enabled
                              ? "border-border bg-muted/60 text-foreground"
                              : "border-border/50 bg-muted/30 text-muted-foreground"
                          }`}
                        >
                          {s.keys}
                        </kbd>
                        <Switch
                          checked={enabled}
                          onCheckedChange={(checked) =>
                            handleToggle(s.id, checked)
                          }
                          aria-label={`Toggle ${s.label} shortcut`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

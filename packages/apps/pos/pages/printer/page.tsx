import { useState } from "react";
import {
  Bluetooth,
  CheckCircle2,
  Printer,
  Unplug,
  Usb,
} from "lucide-react";
import {
  Print,
  type PrintMode,
  type PrintPaperWidth,
  type PrintSettings,
} from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  SectionPageHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
  toast,
} from "xanos/ui";

export default function PosPrinterSettingsPage() {
  const workspace = useUserBranchWorkspace();
  const [settings, setSettings] = useState<PrintSettings>(() =>
    Print.getSettings(),
  );
  const [status, setStatus] = useState(() => Print.status());
  const [busy, setBusy] = useState(false);

  if (!workspace) return null;

  const update = (patch: Partial<PrintSettings>) => {
    const next = Print.saveSettings(patch);
    setSettings(next);
  };

  const refreshStatus = () => setStatus(Print.status());

  const handleConnectUSB = async () => {
    setBusy(true);
    try {
      const res = await Print.connectUSB();
      refreshStatus();
      if (res.ok) {
        update({ mode: "usb" });
        toast.add({
          title: `Connected to ${res.deviceName}`,
          type: "success",
        });
      } else {
        toast.add({ title: res.error || "USB connection failed.", type: "error" });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleConnectBluetooth = async () => {
    setBusy(true);
    try {
      const res = await Print.connectBluetooth();
      refreshStatus();
      if (res.ok) {
        update({ mode: "bluetooth" });
        toast.add({
          title: `Connected to ${res.deviceName}`,
          type: "success",
        });
      } else {
        toast.add({
          title: res.error || "Bluetooth connection failed.",
          type: "error",
        });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnect = async () => {
    await Print.disconnect();
    refreshStatus();
    toast.add({ title: "Printer disconnected.", type: "info" });
  };

  const handleTestPrint = async () => {
    setBusy(true);
    try {
      const res = await Print.test(workspace.org.name);
      if (res.ok) {
        toast.add({
          title:
            res.used === "browser"
              ? "No thermal printer connected — opened browser print fallback."
              : `Test receipt sent via ${res.used.toUpperCase()}.`,
          type: res.used === "browser" ? "info" : "success",
        });
      } else {
        toast.add({ title: res.error || "Test print failed.", type: "error" });
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <SectionPageHeader
        title="Thermal Printer"
        description="Connect a USB or Bluetooth ESC/POS thermal printer for silent receipts. Automatically falls back to browser print when disconnected."
        actions={
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => void handleTestPrint()}
          >
            <Printer className="mr-1.5 size-3.5" />
            Test Print
          </Button>
        }
      />

      {/* Connection Status Card */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
          <div>
            <CardTitle className="text-sm font-semibold">Connection</CardTitle>
            <CardDescription className="text-xs">
              Pair your printer once in Chrome or Edge for instant dialog-free printing.
            </CardDescription>
          </div>
          <Badge variant={status.connected ? "default" : "secondary"}>
            {status.connected ? (
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="size-3" />
                {status.deviceName}
              </span>
            ) : (
              "Not connected (Browser fallback)"
            )}
          </Badge>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            size="sm"
            disabled={busy}
            onClick={() => void handleConnectUSB()}
          >
            <Usb className="mr-1.5 size-3.5" />
            Connect USB Printer
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => void handleConnectBluetooth()}
          >
            <Bluetooth className="mr-1.5 size-3.5" />
            Connect Bluetooth
          </Button>
          {status.connected && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="text-destructive hover:text-destructive"
              onClick={() => void handleDisconnect()}
            >
              <Unplug className="mr-1.5 size-3.5" />
              Disconnect
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Preferences Card */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold">Print Preferences</CardTitle>
          <CardDescription className="text-xs">
            Saved locally on this counter device.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs">Print Mode</Label>
              <Select
                value={settings.mode}
                onValueChange={(v) => v && update({ mode: v as PrintMode })}
              >
                <SelectTrigger className="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="auto">
                    Auto (Thermal if connected, else Browser)
                  </SelectItem>
                  <SelectItem value="usb">Direct USB (ESC/POS)</SelectItem>
                  <SelectItem value="bluetooth">
                    Direct Bluetooth (ESC/POS)
                  </SelectItem>
                  <SelectItem value="browser">Browser Print Only</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label className="text-xs">Paper Width</Label>
              <Select
                value={settings.paperWidth}
                onValueChange={(v) =>
                  v && update({ paperWidth: v as PrintPaperWidth })
                }
              >
                <SelectTrigger className="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="80mm">80mm (48 columns)</SelectItem>
                  <SelectItem value="58mm">58mm (32 columns)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pos-print-footer" className="text-xs">
              Receipt Footer Note
            </Label>
            <Input
              id="pos-print-footer"
              value={settings.footerNote}
              onChange={(e) => update({ footerNote: e.target.value })}
              placeholder="Thank you for shopping with us!"
            />
          </div>

          <div className="flex flex-col gap-3 border-t pt-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-xs font-medium">Auto-cut paper</div>
                <div className="text-[11px] text-muted-foreground">
                  Send ESC/POS paper cut command after each receipt.
                </div>
              </div>
              <Switch
                checked={settings.autoCut}
                onCheckedChange={(checked) => update({ autoCut: checked })}
              />
            </div>

            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-xs font-medium">Auto-print on sale complete</div>
                <div className="text-[11px] text-muted-foreground">
                  Automatically send receipt right after completing checkout.
                </div>
              </div>
              <Switch
                checked={settings.autoPrint}
                onCheckedChange={(checked) => update({ autoPrint: checked })}
              />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

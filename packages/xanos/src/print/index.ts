export type PrintMode = "auto" | "usb" | "bluetooth" | "browser";
export type PrintPaperWidth = "58mm" | "80mm";

export type PrintSettings = {
  mode: PrintMode;
  paperWidth: PrintPaperWidth;
  autoCut: boolean;
  autoPrint: boolean;
  footerNote: string;
};

export type PrintStatus = {
  connected: boolean;
  transport: "usb" | "bluetooth" | null;
  deviceName: string | null;
  usbSupported: boolean;
  bluetoothSupported: boolean;
};

export type PrintReceiptItem = {
  name: string;
  variant?: string | null;
  quantity: number;
  unit?: string | null;
  unitPrice: number;
  lineTotal: number;
};

export type PrintReceiptPayload = {
  orgName: string;
  branchName?: string | null;
  branchPhone?: string | null;
  branchAddress?: string | null;
  currency?: string;
  receiptNumber: string;
  date?: string | Date;
  customerName?: string | null;
  cashierName?: string | null;
  paymentMethod?: string | null;
  items: readonly PrintReceiptItem[];
  subtotal: number;
  discountAmount?: number;
  taxAmount?: number;
  grandTotal: number;
  paidAmount?: number;
  changeAmount?: number;
  dueAmount?: number;
  footerNote?: string | null;
  /** Force a specific paper width for this print job. */
  paperWidth?: PrintPaperWidth;
  /** If true, returns an error instead of falling back to browser print when disconnected. */
  disableBrowserFallback?: boolean;
};

export type PrintResult = {
  ok: boolean;
  used: "usb" | "bluetooth" | "browser" | "none";
  fallback?: boolean;
  error?: string;
};

const STORAGE_KEY = "xanos_print_settings_v1";

const DEFAULT_SETTINGS: PrintSettings = {
  mode: "auto",
  paperWidth: "80mm",
  autoCut: true,
  autoPrint: true,
  footerNote: "Thank you for shopping with us!",
};

function escHtml(val: unknown): string {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function fmtMoney(amount: number, currency = "BDT"): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${currency} ${safe.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function fmtLine(left: string, right: string, cols: number): string {
  const l = left.replace(/\s+/g, " ").trim();
  const r = right.replace(/\s+/g, " ").trim();
  if (l.length + r.length + 1 <= cols) {
    return l + " ".repeat(cols - l.length - r.length) + r;
  }
  const maxLeft = Math.max(4, cols - r.length - 1);
  const clipped = l.length > maxLeft ? `${l.slice(0, maxLeft - 1)}~` : l;
  const pad = Math.max(1, cols - clipped.length - r.length);
  return clipped + " ".repeat(pad) + r;
}

function fmtDate(d?: string | Date): string {
  const dt = d instanceof Date ? d : d ? new Date(d) : new Date();
  if (Number.isNaN(dt.getTime())) return String(d ?? "");
  return dt.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Encodes a receipt payload into raw ESC/POS bytes suitable for 58mm/80mm thermal printers.
 */
function encodeEscPosReceipt(
  payload: PrintReceiptPayload,
  paperWidth: PrintPaperWidth,
  autoCut: boolean,
): Uint8Array {
  const cols = paperWidth === "58mm" ? 32 : 48;
  const currency = payload.currency || "BDT";
  const encoder = new TextEncoder();
  const chunks: number[] = [];

  const push = (bytes: number[] | Uint8Array) => {
    for (let i = 0; i < bytes.length; i++) chunks.push(bytes[i]!);
  };
  const text = (str: string) => push(encoder.encode(`${str}\n`));
  const rule = (ch = "-") => text(ch.repeat(cols));
  const align = (mode: "left" | "center" | "right") =>
    push([0x1b, 0x61, mode === "center" ? 1 : mode === "right" ? 2 : 0]);
  const bold = (on: boolean) => push([0x1b, 0x45, on ? 1 : 0]);
  const size = (double: boolean) => push([0x1d, 0x21, double ? 0x11 : 0x00]);

  // ESC @ — Initialize printer
  push([0x1b, 0x40]);

  // Header
  align("center");
  bold(true);
  size(true);
  text(payload.orgName.slice(0, Math.floor(cols / 2)) || payload.orgName);
  size(false);
  bold(false);
  if (payload.branchName) text(payload.branchName);
  if (payload.branchAddress) text(payload.branchAddress);
  if (payload.branchPhone) text(`Tel: ${payload.branchPhone}`);
  rule("=");

  // Meta
  align("left");
  text(fmtLine("Receipt", payload.receiptNumber, cols));
  text(fmtLine("Date", fmtDate(payload.date), cols));
  if (payload.customerName) text(fmtLine("Customer", payload.customerName, cols));
  if (payload.cashierName) text(fmtLine("Cashier", payload.cashierName, cols));
  rule("-");

  // Items
  for (const it of payload.items) {
    const title =
      it.variant && it.variant !== "Default"
        ? `${it.name} (${it.variant})`
        : it.name;
    text(title.slice(0, cols));
    const qtyLabel = `${it.quantity}${it.unit ? ` ${it.unit}` : ""} x ${it.unitPrice.toFixed(2)}`;
    text(fmtLine(`  ${qtyLabel}`, it.lineTotal.toFixed(2), cols));
  }
  rule("-");

  // Totals
  text(fmtLine("Subtotal", fmtMoney(payload.subtotal, currency), cols));
  if (payload.discountAmount && payload.discountAmount > 0) {
    text(
      fmtLine("Discount", `-${fmtMoney(payload.discountAmount, currency)}`, cols),
    );
  }
  if (payload.taxAmount && payload.taxAmount > 0) {
    text(fmtLine("Tax / VAT", `+${fmtMoney(payload.taxAmount, currency)}`, cols));
  }
  rule("-");
  bold(true);
  text(fmtLine("TOTAL", fmtMoney(payload.grandTotal, currency), cols));
  bold(false);

  if (payload.paidAmount !== undefined) {
    const label = payload.paymentMethod
      ? `Paid (${payload.paymentMethod})`
      : "Paid";
    text(fmtLine(label, fmtMoney(payload.paidAmount, currency), cols));
  }
  if (payload.changeAmount && payload.changeAmount > 0) {
    text(fmtLine("Change", fmtMoney(payload.changeAmount, currency), cols));
  }
  if (payload.dueAmount && payload.dueAmount > 0) {
    bold(true);
    text(fmtLine("Due", fmtMoney(payload.dueAmount, currency), cols));
    bold(false);
  }

  // Footer
  const footer = payload.footerNote?.trim() || "";
  if (footer) {
    text("");
    align("center");
    text(footer);
  }

  // Feed lines
  text("\n\n\n");

  // GS V 66 0 — Partial paper cut
  if (autoCut) {
    push([0x1d, 0x56, 0x42, 0x00]);
  }

  return new Uint8Array(chunks);
}

/**
 * Clean thermal-width HTML receipt fallback for browser printing when no
 * WebUSB / Web Bluetooth printer is connected.
 */
function openBrowserPrint(
  payload: PrintReceiptPayload,
  paperWidth: PrintPaperWidth,
): boolean {
  if (typeof window === "undefined") return false;
  const w = paperWidth === "58mm" ? "58mm" : "80mm";
  const currency = payload.currency || "BDT";
  const rowsHtml = payload.items
    .map((it) => {
      const title =
        it.variant && it.variant !== "Default"
          ? `${it.name} · ${it.variant}`
          : it.name;
      return `
        <tr>
          <td style="padding:3px 0;vertical-align:top">
            <div>${escHtml(title)}</div>
            <div style="font-size:10px;color:#555">${it.quantity}${it.unit ? ` ${escHtml(it.unit)}` : ""} × ${escHtml(fmtMoney(it.unitPrice, currency))}</div>
          </td>
          <td style="padding:3px 0;text-align:right;vertical-align:top;white-space:nowrap">${escHtml(fmtMoney(it.lineTotal, currency))}</td>
        </tr>`;
    })
    .join("");

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escHtml(payload.receiptNumber)}</title>
  <style>
    @page { size: ${w} auto; margin: 0; }
    * { box-sizing: border-box; }
    body {
      width: ${w};
      margin: 0 auto;
      padding: 8px 10px 18px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 11px;
      color: #000;
      line-height: 1.35;
    }
    .center { text-align: center; }
    .bold { font-weight: 700; }
    .hr { border-top: 1px dashed #333; margin: 6px 0; }
    .row { display: flex; justify-content: space-between; gap: 8px; }
    table { width: 100%; border-collapse: collapse; }
  </style>
</head>
<body>
  <div class="center">
    <div class="bold" style="font-size:14px">${escHtml(payload.orgName)}</div>
    ${payload.branchName ? `<div>${escHtml(payload.branchName)}</div>` : ""}
    ${payload.branchAddress ? `<div style="font-size:10px">${escHtml(payload.branchAddress)}</div>` : ""}
    ${payload.branchPhone ? `<div style="font-size:10px">Tel: ${escHtml(payload.branchPhone)}</div>` : ""}
  </div>
  <div class="hr"></div>
  <div class="row"><span>Receipt</span><span>${escHtml(payload.receiptNumber)}</span></div>
  <div class="row"><span>Date</span><span>${escHtml(fmtDate(payload.date))}</span></div>
  ${payload.customerName ? `<div class="row"><span>Customer</span><span>${escHtml(payload.customerName)}</span></div>` : ""}
  ${payload.cashierName ? `<div class="row"><span>Cashier</span><span>${escHtml(payload.cashierName)}</span></div>` : ""}
  <div class="hr"></div>
  <table>${rowsHtml}</table>
  <div class="hr"></div>
  <div class="row"><span>Subtotal</span><span>${escHtml(fmtMoney(payload.subtotal, currency))}</span></div>
  ${payload.discountAmount ? `<div class="row"><span>Discount</span><span>-${escHtml(fmtMoney(payload.discountAmount, currency))}</span></div>` : ""}
  ${payload.taxAmount ? `<div class="row"><span>Tax / VAT</span><span>+${escHtml(fmtMoney(payload.taxAmount, currency))}</span></div>` : ""}
  <div class="row bold" style="font-size:13px;margin-top:3px"><span>Total</span><span>${escHtml(fmtMoney(payload.grandTotal, currency))}</span></div>
  ${payload.paidAmount !== undefined ? `<div class="row"><span>Paid${payload.paymentMethod ? ` (${escHtml(payload.paymentMethod)})` : ""}</span><span>${escHtml(fmtMoney(payload.paidAmount, currency))}</span></div>` : ""}
  ${payload.changeAmount ? `<div class="row"><span>Change</span><span>${escHtml(fmtMoney(payload.changeAmount, currency))}</span></div>` : ""}
  ${payload.dueAmount ? `<div class="row bold"><span>Due</span><span>${escHtml(fmtMoney(payload.dueAmount, currency))}</span></div>` : ""}
  ${payload.footerNote ? `<div class="hr"></div><div class="center" style="font-size:10px">${escHtml(payload.footerNote)}</div>` : ""}
  <script>window.onload = function(){ window.print(); setTimeout(function(){ window.close(); }, 300); };</script>
</body>
</html>`;

  const win = window.open("", "_blank", "width=380,height=640");
  if (!win) return false;
  win.document.open();
  win.document.write(html);
  win.document.close();
  return true;
}

class PrintService {
  private usbDevice: any = null;
  private usbEndpoint = 1;
  private btDevice: any = null;
  private btCharacteristic: any = null;

  getSettings(): PrintSettings {
    if (typeof window === "undefined") return { ...DEFAULT_SETTINGS };
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_SETTINGS };
      const parsed = JSON.parse(raw);
      return {
        mode:
          parsed?.mode === "usb" ||
          parsed?.mode === "bluetooth" ||
          parsed?.mode === "browser"
            ? parsed.mode
            : "auto",
        paperWidth: parsed?.paperWidth === "58mm" ? "58mm" : "80mm",
        autoCut: parsed?.autoCut !== false,
        autoPrint: Boolean(parsed?.autoPrint),
        footerNote:
          typeof parsed?.footerNote === "string"
            ? parsed.footerNote
            : DEFAULT_SETTINGS.footerNote,
      };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  saveSettings(patch: Partial<PrintSettings>): PrintSettings {
    const next: PrintSettings = { ...this.getSettings(), ...patch };
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
    }
    return next;
  }

  status(): PrintStatus {
    const nav = typeof navigator !== "undefined" ? (navigator as any) : null;
    const usbConnected = Boolean(this.usbDevice && this.usbDevice.opened);
    const btConnected = Boolean(
      this.btDevice?.gatt?.connected && this.btCharacteristic,
    );
    return {
      connected: usbConnected || btConnected,
      transport: usbConnected ? "usb" : btConnected ? "bluetooth" : null,
      deviceName: usbConnected
        ? (this.usbDevice?.productName || "USB Thermal Printer")
        : btConnected
          ? (this.btDevice?.name || "Bluetooth Thermal Printer")
          : null,
      usbSupported: Boolean(nav?.usb?.requestDevice),
      bluetoothSupported: Boolean(nav?.bluetooth?.requestDevice),
    };
  }

  async connectUSB(): Promise<{ ok: boolean; deviceName?: string; error?: string }> {
    const nav = typeof navigator !== "undefined" ? (navigator as any) : null;
    if (!nav?.usb?.requestDevice) {
      return {
        ok: false,
        error: "WebUSB is not supported in this browser. Use Chrome or Edge.",
      };
    }
    try {
      const device = await nav.usb.requestDevice({ filters: [] });
      await device.open();
      if (device.configuration === null) {
        await device.selectConfiguration(1);
      }
      const iface =
        device.configuration?.interfaces?.find((i: any) =>
          i.alternates?.some((a: any) => a.interfaceClass === 7),
        ) ?? device.configuration?.interfaces?.[0];
      if (!iface) {
        return { ok: false, error: "No USB printer interface found." };
      }
      await device.claimInterface(iface.interfaceNumber);
      const alt =
        iface.alternates?.find((a: any) =>
          a.endpoints?.some((e: any) => e.direction === "out"),
        ) ?? iface.alternates?.[0];
      const outEp = alt?.endpoints?.find((e: any) => e.direction === "out");
      this.usbDevice = device;
      this.usbEndpoint = outEp?.endpointNumber ?? 1;
      this.saveSettings({ mode: "usb" });
      return {
        ok: true,
        deviceName: device.productName || "USB Thermal Printer",
      };
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error ? err.message : "Failed to connect USB printer.",
      };
    }
  }

  async connectBluetooth(): Promise<{
    ok: boolean;
    deviceName?: string;
    error?: string;
  }> {
    const nav = typeof navigator !== "undefined" ? (navigator as any) : null;
    if (!nav?.bluetooth?.requestDevice) {
      return {
        ok: false,
        error:
          "Web Bluetooth is not supported in this browser. Use Chrome or Edge.",
      };
    }
    try {
      const printerServiceUuids = [
        "000018f0-0000-1000-8000-00805f9b34fb",
        "0000ff00-0000-1000-8000-00805f9b34fb",
        "49535343-fe7d-4ae5-8fa9-9fafd205e455",
      ];
      const device = await nav.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: printerServiceUuids,
      });
      const server = await device.gatt.connect();
      let char: any = null;
      for (const uuid of printerServiceUuids) {
        try {
          const service = await server.getPrimaryService(uuid);
          const chars = await service.getCharacteristics();
          char = chars.find(
            (c: any) =>
              c.properties?.write || c.properties?.writeWithoutResponse,
          );
          if (char) break;
        } catch {
          // try next service UUID
        }
      }
      if (!char) {
        return {
          ok: false,
          error: "Connected device does not expose a printable characteristic.",
        };
      }
      this.btDevice = device;
      this.btCharacteristic = char;
      this.saveSettings({ mode: "bluetooth" });
      return {
        ok: true,
        deviceName: device.name || "Bluetooth Thermal Printer",
      };
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Failed to connect Bluetooth printer.",
      };
    }
  }

  async disconnect(): Promise<void> {
    try {
      if (this.usbDevice?.opened) {
        await this.usbDevice.close();
      }
    } catch {
      // ignore
    }
    try {
      if (this.btDevice?.gatt?.connected) {
        this.btDevice.gatt.disconnect();
      }
    } catch {
      // ignore
    }
    this.usbDevice = null;
    this.btCharacteristic = null;
    this.btDevice = null;
  }

  /** Send raw ESC/POS bytes to the currently connected thermal printer. */
  async raw(bytes: Uint8Array): Promise<PrintResult> {
    const st = this.status();
    if (st.transport === "usb" && this.usbDevice) {
      try {
        await this.usbDevice.transferOut(this.usbEndpoint, bytes);
        return { ok: true, used: "usb" };
      } catch (err) {
        return {
          ok: false,
          used: "usb",
          error: err instanceof Error ? err.message : "USB print failed.",
        };
      }
    }
    if (st.transport === "bluetooth" && this.btCharacteristic) {
      try {
        const chunkSize = 180;
        for (let i = 0; i < bytes.length; i += chunkSize) {
          const chunk = bytes.slice(i, i + chunkSize);
          if (this.btCharacteristic.properties?.writeWithoutResponse) {
            await this.btCharacteristic.writeValueWithoutResponse(chunk);
          } else {
            await this.btCharacteristic.writeValue(chunk);
          }
        }
        return { ok: true, used: "bluetooth" };
      } catch (err) {
        return {
          ok: false,
          used: "bluetooth",
          error: err instanceof Error ? err.message : "Bluetooth print failed.",
        };
      }
    }
    return { ok: false, used: "none", error: "No thermal printer connected." };
  }

  /**
   * Print a receipt:
   * - If a USB/Bluetooth thermal printer is connected (and mode != "browser"),
   *   sends raw ESC/POS bytes silently with zero dialog.
   * - Otherwise falls back cleanly to browser thermal-width print preview.
   */
  async receipt(payload: PrintReceiptPayload): Promise<PrintResult> {
    const settings = this.getSettings();
    const paperWidth = payload.paperWidth ?? settings.paperWidth;
    const footerNote = payload.footerNote ?? settings.footerNote;
    const enriched: PrintReceiptPayload = { ...payload, paperWidth, footerNote };
    const st = this.status();

    const shouldTryDirect =
      settings.mode !== "browser" && st.connected;

    if (shouldTryDirect) {
      const bytes = encodeEscPosReceipt(enriched, paperWidth, settings.autoCut);
      const res = await this.raw(bytes);
      if (res.ok) return res;
      if (payload.disableBrowserFallback) return res;
    }

    if (payload.disableBrowserFallback) {
      return {
        ok: false,
        used: "none",
        error: "No thermal printer connected.",
      };
    }

    const ok = openBrowserPrint(enriched, paperWidth);
    return ok
      ? { ok: true, used: "browser", fallback: settings.mode !== "browser" }
      : {
          ok: false,
          used: "browser",
          error: "Please allow popups to print the receipt.",
        };
  }

  /** Print a short test slip to verify printer connection and paper width. */
  async test(orgName = "Xanifly POS"): Promise<PrintResult> {
    return this.receipt({
      orgName,
      branchName: "Printer Test",
      currency: "BDT",
      receiptNumber: "TEST-0001",
      date: new Date(),
      items: [
        {
          name: "Thermal Print Test",
          quantity: 1,
          unit: "pcs",
          unitPrice: 0,
          lineTotal: 0,
        },
      ],
      subtotal: 0,
      grandTotal: 0,
      footerNote: "If you can read this, your printer is ready!",
    });
  }
}

export const Print = new PrintService();

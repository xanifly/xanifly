# `Print`

Thermal receipt printing service supporting **WebUSB**, **Web Bluetooth**, raw **ESC/POS** encoding (`58mm` / `80mm`), and clean **browser print preview fallback**.

**Import:** `import { Print, type PrintMode, type PrintPaperWidth, type PrintReceiptItem, type PrintReceiptPayload, type PrintResult, type PrintSettings, type PrintStatus } from "xanos";`

## Methods

| Method | Signature | Description |
| --- | --- | --- |
| `Print.getSettings()` | `() => PrintSettings` | Reads printer preferences from `localStorage` (`xanos_print_settings_v1`). |
| `Print.saveSettings(patch)` | `(patch: Partial<PrintSettings>) => PrintSettings` | Persists partial printer settings and returns updated config. |
| `Print.status()` | `() => PrintStatus` | Returns live connection state (`connected`, `transport`, `deviceName`, `usbSupported`, `bluetoothSupported`). |
| `Print.connectUSB()` | `() => Promise<{ ok, deviceName?, error? }>` | Prompts WebUSB device picker, claims printer interface, and sets mode to `"usb"`. |
| `Print.connectBluetooth()` | `() => Promise<{ ok, deviceName?, error? }>` | Prompts Web Bluetooth picker, connects GATT characteristic, and sets mode to `"bluetooth"`. |
| `Print.disconnect()` | `() => Promise<void>` | Closes active USB/Bluetooth connection. |
| `Print.raw(bytes)` | `(bytes: Uint8Array) => Promise<PrintResult>` | Sends raw ESC/POS bytes directly to the connected thermal printer. |
| `Print.receipt(payload)` | `(payload: PrintReceiptPayload) => Promise<PrintResult>` | Prints via connected thermal printer silently, or falls back to thermal-width HTML browser print (unless `disableBrowserFallback: true`). |
| `Print.test(orgName?)` | `(orgName?: string) => Promise<PrintResult>` | Prints a short test slip (`TEST-0001`). |

## Example

```ts
const res = await Print.receipt({
  orgName: workspace.org.name,
  branchName: workspace.branch.name,
  currency: workspace.org.currency,
  receiptNumber: "INV-1042",
  items: [{ name: "Polo Shirt", quantity: 2, unitPrice: 500, lineTotal: 1000 }],
  subtotal: 1000,
  grandTotal: 1000,
  paidAmount: 1000,
  paymentMethod: "Cash",
});

if (!res.ok) console.error(res.error);
```

## `PrintSettings`

- `mode`: `"auto" | "usb" | "bluetooth" | "browser"` (default `"auto"`)
- `paperWidth`: `"58mm" | "80mm"` (default `"80mm"`)
- `autoCut`: `boolean` (default `true`)
- `autoPrint`: `boolean` (default `true`)
- `footerNote`: `string`

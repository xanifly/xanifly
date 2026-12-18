/// <reference path="../../../../node_modules/xanix/dist/types/globals.d.ts" />
/// <reference path="../../../../node_modules/xanix/dist/types/assets.d.ts" />

declare module "virtual:xanos-configs" {
  export interface XanosDiscoveredConfigEntry {
    packageName: string;
    kind: "app" | "integration";
    slug: string;
    config: Record<string, any>;
  }

  const configs: XanosDiscoveredConfigEntry[];
  export default configs;
}

declare module "virtual:xanos-models" {
  const modelsLoaded: true;
  export default modelsLoaded;
}

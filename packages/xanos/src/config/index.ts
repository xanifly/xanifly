import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { XanixConfig } from "xanix";
import react from "xanix/react";
import { discoverXanosPackages, type DiscoveredXanosPackage } from "../node";

const XANOS_PKG_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);

const VIRTUAL_CONFIGS_ID = "virtual:xanos-configs";
const RESOLVED_CONFIGS_ID = "\0virtual:xanos-configs";

const VIRTUAL_MODELS_ID = "virtual:xanos-models";
const RESOLVED_MODELS_ID = "\0virtual:xanos-models";

type AppRootEntry = NonNullable<XanixConfig["apps"]>[number];

function buildPackageAppRoots(pkg: DiscoveredXanosPackage): AppRootEntry[] {
  const roots: AppRootEntry[] = [];

  if (pkg.pagesDir) {
    if (pkg.kind === "integration") {
      roots.push({
        name: "user",
        dir: pkg.pagesDir,
        basePath:
          pkg.meta.userBasePath ??
          pkg.meta.basePath ??
          `/[org]/[branch]/settings/integrations/${pkg.slug}`,
      });
    } else {
      const audiences = pkg.meta.audiences ?? ["admin", "user"];
      if (audiences.includes("admin")) {
        roots.push({
          name: "admin",
          dir: pkg.pagesDir,
          basePath: pkg.meta.adminBasePath ?? `/${pkg.slug}`,
        });
      }
      if (audiences.includes("user")) {
        roots.push({
          name: "user",
          dir: pkg.pagesDir,
          basePath: pkg.meta.userBasePath ?? `/[org]/[branch]/${pkg.slug}`,
        });
      }
    }
  }

  if (pkg.publicDir) {
    const hasNestedApiDir = fs.existsSync(path.join(pkg.publicDir, "api"));
    roots.push({
      name: "public",
      dir: pkg.publicDir,
      basePath:
        pkg.meta.publicBasePath ??
        (pkg.kind === "app"
          ? `/${pkg.slug}`
          : hasNestedApiDir
            ? ""
            : `/api/webhooks/${pkg.slug}`),
    });
  }

  if (pkg.apiDir) {
    roots.push({
      name: "user",
      dir: pkg.apiDir,
      basePath:
        pkg.meta.apiBasePath ??
        (pkg.kind === "integration"
          ? `/api/integrations/${pkg.slug}`
          : `/api/apps/${pkg.slug}`),
    });
  }

  return roots;
}

function createXanosPlugin(
  cwd: string,
): NonNullable<XanixConfig["plugins"]>[number] {
  return ({ dev, ssr }) => ({
    name: "xanos:modules",
    resolveId(id: string) {
      if (id === VIRTUAL_CONFIGS_ID) return RESOLVED_CONFIGS_ID;
      if (id === VIRTUAL_MODELS_ID) return RESOLVED_MODELS_ID;
      return null;
    },
    load(id: string) {
      if (id === RESOLVED_CONFIGS_ID) {
        const packages = discoverXanosPackages(cwd);
        if (dev) {
          this.addWatchFile(path.join(cwd, "package.json"));
        }

        const imports: string[] = [];
        const entries: string[] = [];

        packages.forEach((pkg, idx) => {
          if (!pkg.configFile) return;
          if (dev) {
            this.addWatchFile(pkg.configFile);
          }
          const varName = `cfg_${idx}`;
          imports.push(
            `import ${varName} from ${JSON.stringify(pkg.configFile)};`,
          );
          entries.push(
            `{ packageName: ${JSON.stringify(pkg.name)}, kind: ${JSON.stringify(pkg.kind)}, slug: ${JSON.stringify(pkg.slug)}, config: ${varName} }`,
          );
        });

        return {
          code: `${imports.join("\n")}\nconst configs = [\n  ${entries.join(",\n  ")}\n];\nexport default configs;\n`,
          map: null,
        };
      }

      if (id === RESOLVED_MODELS_ID) {
        const packages = discoverXanosPackages(cwd);
        if (dev) {
          this.addWatchFile(path.join(cwd, "package.json"));
        }

        const imports = [`import "xanos/db";`];
        for (const pkg of packages) {
          if (!pkg.dbFile) continue;
          if (dev) {
            this.addWatchFile(pkg.dbFile);
          }
          imports.push(`import ${JSON.stringify(pkg.dbFile)};`);
        }

        return {
          code: `${imports.join("\n")}\nexport default true;\n`,
          map: null,
        };
      }

      return null;
    },
    transform(code: string, id: string) {
      const normalizedId = id.replace(/\\/g, "/");
      const serverTs = path.resolve(cwd, "server.ts").replace(/\\/g, "/");
      const serverJs = path.resolve(cwd, "server.js").replace(/\\/g, "/");

      if (ssr && (normalizedId === serverTs || normalizedId === serverJs)) {
        if (!code.includes(VIRTUAL_MODELS_ID)) {
          return {
            code: `import ${JSON.stringify(VIRTUAL_MODELS_ID)};\n${code}`,
            map: null,
          };
        }
      }

      if (!ssr && normalizedId.endsWith("/xanix/dist/runtime.js")) {
        if (!code.includes(VIRTUAL_MODELS_ID)) {
          return {
            code: `import ${JSON.stringify(VIRTUAL_MODELS_ID)};\n${code}`,
            map: null,
          };
        }
      }

      return null;
    },
  });
}

export interface DefineXanosOptions
  extends Omit<Partial<XanixConfig>, "adapters"> {
  adapters?: XanixConfig["adapters"];
  cwd?: string;
}

export function defineXanos(
  options: DefineXanosOptions = {},
): XanixConfig {
  const cwd = options.cwd ?? process.cwd();
  const packages = discoverXanosPackages(cwd);

  const defaultApps: AppRootEntry[] = [
    { name: "public", dir: path.join(XANOS_PKG_DIR, "app", "public") },
    { name: "admin", dir: path.join(XANOS_PKG_DIR, "app", "admin") },
    { name: "user", dir: path.join(XANOS_PKG_DIR, "app", "user") },
  ];

  const baseApps = options.apps ?? defaultApps;
  const packageApps = packages.flatMap(buildPackageAppRoots);

  const rootPkgExists = fs.existsSync(path.join(cwd, "package.json"));
  if (!rootPkgExists) {
    throw new Error(`[xanos] Missing package.json in ${cwd}`);
  }

  return {
    adapters: options.adapters ?? [react()],
    apps: [...baseApps, ...packageApps],
    plugins: [...(options.plugins ?? []), createXanosPlugin(cwd)],
    cache: options.cache ?? {
      storage: { name: "memory" },
    },
    ...(options.runtime ? { runtime: options.runtime } : {}),
  };
}

export default defineXanos;

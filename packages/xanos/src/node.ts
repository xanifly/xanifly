import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const XANOS_PKG_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

export type XanosPackageKind = "app" | "integration";

export interface XanosPackageMeta {
  kind?: XanosPackageKind;
  slug?: string;
  basePath?: string;
  adminBasePath?: string;
  userBasePath?: string;
  publicBasePath?: string;
  apiBasePath?: string;
  audiences?: Array<"admin" | "user">;
}

export interface DiscoveredXanosPackage {
  name: string;
  slug: string;
  kind: XanosPackageKind;
  dir: string;
  meta: XanosPackageMeta;
  configFile: string | null;
  dbFile: string | null;
  pagesDir: string | null;
  publicDir: string | null;
  apiDir: string | null;
}

const SCRIPT_EXTS = [".ts", ".tsx", ".mts", ".js", ".mjs"];

function findEntryFile(dir: string, baseName: string): string | null {
  for (const ext of SCRIPT_EXTS) {
    const candidate = path.join(dir, `${baseName}${ext}`);
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
  }
  return null;
}

function readJsonFile<T>(filePath: string): T | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
  } catch {
    return null;
  }
}

function resolvePackageDir(pkgName: string, cwd: string): string | null {
  const shortName = pkgName.startsWith("@xanos/")
    ? pkgName.slice("@xanos/".length)
    : pkgName;

  const candidates = [
    path.join(cwd, "node_modules", pkgName),
    path.join(cwd, "packages", "apps", shortName),
    path.join(cwd, "packages", "integrations", shortName),
    path.join(cwd, "packages", shortName),
  ];

  for (const candidate of candidates) {
    const pkgJson = path.join(candidate, "package.json");
    if (fs.existsSync(pkgJson)) {
      return fs.realpathSync(candidate);
    }
  }

  return null;
}

function inferKind(
  pkgDir: string,
  meta: XanosPackageMeta,
): XanosPackageKind {
  if (meta.kind === "integration" || meta.kind === "app") {
    return meta.kind;
  }
  const normalized = pkgDir.replace(/\\/g, "/");
  if (normalized.includes("/integrations/")) {
    return "integration";
  }
  return "app";
}

export function discoverXanosPackages(
  cwd = process.cwd(),
): DiscoveredXanosPackage[] {
  const rootPkgPath = path.join(cwd, "package.json");
  const rootPkg = readJsonFile<{
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  }>(rootPkgPath);

  const declaredNames = new Set<string>();
  for (const depMap of [rootPkg?.dependencies, rootPkg?.devDependencies]) {
    if (!depMap) continue;
    for (const name of Object.keys(depMap)) {
      if (name.startsWith("@xanos/")) {
        declaredNames.add(name);
      }
    }
  }

  const discovered: DiscoveredXanosPackage[] = [];
  const seenNames = new Set<string>();

  for (const pkgName of declaredNames) {
    if (seenNames.has(pkgName)) continue;
    const pkgDir = resolvePackageDir(pkgName, cwd);
    if (!pkgDir) continue;
    seenNames.add(pkgName);

    const pkgJson = readJsonFile<{
      name?: string;
      xanos?: XanosPackageMeta;
    }>(path.join(pkgDir, "package.json"));

    const meta = pkgJson?.xanos ?? {};
    const slug = meta.slug?.trim() || pkgName.replace(/^@xanos\//, "");
    const kind = inferKind(pkgDir, meta);

    const pagesCandidate = path.join(pkgDir, "pages");
    const publicCandidate = path.join(pkgDir, "public");
    const apiCandidate = path.join(pkgDir, "api");

    discovered.push({
      name: pkgJson?.name || pkgName,
      slug,
      kind,
      dir: pkgDir,
      meta,
      configFile: findEntryFile(pkgDir, "config"),
      dbFile: findEntryFile(pkgDir, "db"),
      pagesDir:
        fs.existsSync(pagesCandidate) && fs.statSync(pagesCandidate).isDirectory()
          ? pagesCandidate
          : null,
      publicDir:
        fs.existsSync(publicCandidate) && fs.statSync(publicCandidate).isDirectory()
          ? publicCandidate
          : null,
      apiDir:
        fs.existsSync(apiCandidate) && fs.statSync(apiCandidate).isDirectory()
          ? apiCandidate
          : null,
    });
  }

  return discovered.sort((a, b) => a.name.localeCompare(b.name));
}

const NODE_MODELS_KEY = "__XANOS_NODE_MODELS_LOADED__";

export async function loadXanosPackageModelsNode(
  cwd = process.cwd(),
): Promise<void> {
  const g = globalThis as Record<string, unknown>;
  if (g[NODE_MODELS_KEY]) return;
  g[NODE_MODELS_KEY] = true;

  const pkgs = discoverXanosPackages(cwd).filter((p) => Boolean(p.dbFile));
  if (pkgs.length === 0) return;

  const { createJiti } = await import("jiti");
  const jiti = createJiti(import.meta.url, {
    interopDefault: true,
    alias: {
      "@": path.resolve(XANOS_PKG_DIR, "src"),
      xanos: path.resolve(XANOS_PKG_DIR, "src/index.ts"),
      "xanos/db": path.resolve(XANOS_PKG_DIR, "src/db/index.ts"),
      "xanos/db/utils": path.resolve(XANOS_PKG_DIR, "src/db/utils.ts"),
      "xanos/config": path.resolve(XANOS_PKG_DIR, "src/config/index.ts"),
      "xanos/node": path.resolve(XANOS_PKG_DIR, "src/node.ts"),
    },
  });

  for (const pkg of pkgs) {
    if (pkg.dbFile) {
      await jiti.import(pkg.dbFile);
    }
  }
}

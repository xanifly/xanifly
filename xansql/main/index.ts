export * from "xanos/db";
export { default } from "xanos/db";

const isXqlCli =
  typeof window === "undefined" &&
  typeof process !== "undefined" &&
  Array.isArray(process.argv) &&
  process.argv.some((arg) => arg.includes("xql"));

if (isXqlCli) {
  const nodeMod = "xanos/node";
  const mod = (await import(nodeMod)) as {
    loadXanosPackageModelsNode?: () => Promise<void>;
  };
  await mod.loadXanosPackageModelsNode?.();
}

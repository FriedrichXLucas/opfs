import { DenoFileSystemAdapter } from "./DenoFileSystemAdapter.class.js";
import { BunFileSystemAdapter } from "./BunFileSystemAdapter.class.js";

export class RuntimeFileSystemAdapter {
  static detectRuntimeName() {
    if (typeof globalThis.Deno !== "undefined") {
      return "deno";
    }
    if (typeof globalThis.Bun !== "undefined") {
      return "bun";
    }
    return "unknown";
  }

  static createAdapter() {
    const runtimeName = RuntimeFileSystemAdapter.detectRuntimeName();
    if (runtimeName === "deno") {
      return new DenoFileSystemAdapter();
    }
    if (runtimeName === "bun") {
      return new BunFileSystemAdapter();
    }
    throw new Error("Unsupported runtime. This fallback only supports Deno and Bun.");
  }
}

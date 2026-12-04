export class TemporaryRootProvider {
  #fileSystemAdapter;
  #rootPath;
  #isPersistent;
  #isCleanupRegistered;

  constructor(fileSystemAdapter) {
    this.#fileSystemAdapter = fileSystemAdapter;
    this.#rootPath = null;
    this.#isPersistent = false;
    this.#isCleanupRegistered = false;
  }

  get rootPath() {
    return this.#rootPath;
  }

  get isPersistent() {
    return this.#isPersistent;
  }

  async createRoot(persistentDirectoryPath) {
    if (this.#rootPath !== null) {
      return this.#rootPath;
    }

    if (typeof persistentDirectoryPath === "string" && persistentDirectoryPath.length > 0) {
      const normalizedPath = persistentDirectoryPath.replaceAll("\\", "/");
      await this.#fileSystemAdapter.createDirectory(normalizedPath);
      this.#rootPath = normalizedPath;
      this.#isPersistent = true;
      return this.#rootPath;
    }

    const temporaryPath = await this.#fileSystemAdapter.createTemporaryDirectory();
    this.#rootPath = temporaryPath.replaceAll("\\", "/");
    this.#isPersistent = false;
    this.registerCleanup();
    return this.#rootPath;
  }

  registerCleanup() {
    if (this.#isCleanupRegistered) {
      return;
    }
    this.#isCleanupRegistered = true;

    const cleanupHandler = () => {
      this.removeRootSynchronously();
    };

    if (typeof globalThis.Deno !== "undefined") {
      globalThis.addEventListener("unload", cleanupHandler);
      Deno.addSignalListener("SIGINT", () => {
        cleanupHandler();
        Deno.exit(130);
      });
    } else if (typeof globalThis.process?.on === "function") {
      globalThis.process.on("exit", cleanupHandler);
      globalThis.process.on("SIGINT", () => {
        globalThis.process.exit(130);
      });
    }
  }

  removeRootSynchronously() {
    if (this.#rootPath === null || this.#isPersistent) {
      return false;
    }
    const removalSucceeded = this.#fileSystemAdapter.removeEntrySynchronously(this.#rootPath);
    this.#rootPath = null;
    return removalSucceeded;
  }
}

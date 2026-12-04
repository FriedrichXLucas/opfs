import { RuntimeFileSystemAdapter } from "./RuntimeFileSystemAdapter.class.js";
import { TemporaryRootProvider } from "./TemporaryRootProvider.class.js";
import { EmulatedDirectoryHandle } from "./EmulatedDirectoryHandle.class.js";

export default class OpfsFallbackInstaller {
  static #installationPromise = null;

  static isNativeStorageAvailable() {
    return typeof globalThis.navigator?.storage?.getDirectory === "function";
  }

  static async install(options = {}) {
    if (OpfsFallbackInstaller.isNativeStorageAvailable()) {
      return await globalThis.navigator.storage.getDirectory();
    }
    if (OpfsFallbackInstaller.#installationPromise === null) {
      OpfsFallbackInstaller.#installationPromise = OpfsFallbackInstaller.#performInstallation(options);
    }
    return await OpfsFallbackInstaller.#installationPromise;
  }

  static async #performInstallation(options) {
    const fileSystemAdapter = RuntimeFileSystemAdapter.createAdapter();
    const temporaryRootProvider = new TemporaryRootProvider(fileSystemAdapter);
    const persistentDirectoryPath = options.persistentDirectoryPath;
    const rootPath = await temporaryRootProvider.createRoot(persistentDirectoryPath);
    const rootName = typeof persistentDirectoryPath === "string" && persistentDirectoryPath.length > 0
      ? rootPath.split("/").pop()
      : "opfs-root";
    const rootHandle = new EmulatedDirectoryHandle(rootName, rootPath, fileSystemAdapter);
    OpfsFallbackInstaller.#attachStorageInterface(rootHandle);
    return rootHandle;
  }

  static #attachStorageInterface(rootHandle) {
    const storageManager = {
      getDirectory: async () => rootHandle,
      persist: async () => true,
      persisted: async () => true,
      estimate: async () => ({ quota: Number.MAX_SAFE_INTEGER, usage: 0 })
    };

    if (typeof globalThis.navigator === "undefined") {
      Object.defineProperty(globalThis, "navigator", {
        value: {},
        configurable: true,
        writable: true
      });
    }

    Object.defineProperty(globalThis.navigator, "storage", {
      value: storageManager,
      configurable: true,
      writable: true,
      enumerable: true
    });
  }
}

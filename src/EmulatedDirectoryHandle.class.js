import { EmulatedFileHandle } from "./EmulatedFileHandle.class.js";
import { EmulatedFileSystemHelper } from "./EmulatedFileSystemHelper.class.js";

export class EmulatedDirectoryHandle {
  #directoryName;
  #directoryPath;
  #fileSystemAdapter;

  constructor(directoryName, directoryPath, fileSystemAdapter) {
    this.#directoryName = directoryName;
    this.#directoryPath = directoryPath;
    this.#fileSystemAdapter = fileSystemAdapter;
  }

  get kind() {
    return "directory";
  }

  get name() {
    return this.#directoryName;
  }

  getEmulatedPath() {
    return this.#directoryPath;
  }

  async isSameEntry(otherHandle) {
    return otherHandle instanceof EmulatedDirectoryHandle && otherHandle.getEmulatedPath() === this.#directoryPath;
  }

  async getDirectoryHandle(entryName, options = {}) {
    EmulatedFileSystemHelper.validateEntryName(entryName);
    const childPath = EmulatedFileSystemHelper.joinPath(this.#directoryPath, entryName);
    const existingKind = await this.#fileSystemAdapter.getEntryKind(childPath);

    if (existingKind === "file") {
      throw EmulatedFileSystemHelper.createDomException("TypeMismatchError", "An entry with this name is a file.");
    }
    if (existingKind === null) {
      if (options.create !== true) {
        throw EmulatedFileSystemHelper.createDomException("NotFoundError", "The directory was not found.");
      }
      await this.#fileSystemAdapter.createDirectory(childPath);
    }
    return new EmulatedDirectoryHandle(entryName, childPath, this.#fileSystemAdapter);
  }

  async getFileHandle(entryName, options = {}) {
    EmulatedFileSystemHelper.validateEntryName(entryName);
    const childPath = EmulatedFileSystemHelper.joinPath(this.#directoryPath, entryName);
    const existingKind = await this.#fileSystemAdapter.getEntryKind(childPath);

    if (existingKind === "directory") {
      throw EmulatedFileSystemHelper.createDomException("TypeMismatchError", "An entry with this name is a directory.");
    }
    if (existingKind === null) {
      if (options.create !== true) {
        throw EmulatedFileSystemHelper.createDomException("NotFoundError", "The file was not found.");
      }
      await this.#fileSystemAdapter.writeFileBytes(childPath, new Uint8Array(0));
    }
    return new EmulatedFileHandle(entryName, childPath, this.#directoryPath, this.#fileSystemAdapter);
  }

  async removeEntry(entryName, options = {}) {
    EmulatedFileSystemHelper.validateEntryName(entryName);
    const childPath = EmulatedFileSystemHelper.joinPath(this.#directoryPath, entryName);
    const existingKind = await this.#fileSystemAdapter.getEntryKind(childPath);
    const shouldRemoveRecursively = options.recursive === true;

    if (existingKind === null) {
      throw EmulatedFileSystemHelper.createDomException("NotFoundError", "The entry was not found.");
    }
    if (existingKind === "directory" && !shouldRemoveRecursively) {
      const childEntries = await this.#fileSystemAdapter.listDirectoryEntries(childPath);
      const visibleEntries = childEntries.filter((childEntry) => {
        return !EmulatedFileSystemHelper.isInternalSwapEntry(childEntry.name);
      });
      if (visibleEntries.length > 0) {
        throw EmulatedFileSystemHelper.createDomException("InvalidModificationError", "The directory is not empty.");
      }
    }
    await this.#fileSystemAdapter.removeEntry(childPath, shouldRemoveRecursively);
  }

  async resolve(possibleDescendantHandle) {
    const isDirectoryOrFile = possibleDescendantHandle instanceof EmulatedDirectoryHandle
      || possibleDescendantHandle instanceof EmulatedFileHandle;
    if (!isDirectoryOrFile) {
      return null;
    }
    const descendantPath = possibleDescendantHandle.getEmulatedPath();
    if (descendantPath === this.#directoryPath) {
      return [];
    }
    const prefixPath = `${this.#directoryPath}/`;
    if (!descendantPath.startsWith(prefixPath)) {
      return null;
    }
    return descendantPath.slice(prefixPath.length).split("/");
  }

  async *entries() {
    const directoryEntries = await this.#fileSystemAdapter.listDirectoryEntries(this.#directoryPath);
    for (const directoryEntry of directoryEntries) {
      if (EmulatedFileSystemHelper.isInternalSwapEntry(directoryEntry.name)) {
        continue;
      }
      const childPath = EmulatedFileSystemHelper.joinPath(this.#directoryPath, directoryEntry.name);
      if (directoryEntry.kind === "directory") {
        yield [directoryEntry.name, new EmulatedDirectoryHandle(directoryEntry.name, childPath, this.#fileSystemAdapter)];
      } else {
        yield [directoryEntry.name, new EmulatedFileHandle(directoryEntry.name, childPath, this.#directoryPath, this.#fileSystemAdapter)];
      }
    }
  }

  async *keys() {
    for await (const [entryName] of this.entries()) {
      yield entryName;
    }
  }

  async *values() {
    for await (const [, entryHandle] of this.entries()) {
      yield entryHandle;
    }
  }

  [Symbol.asyncIterator]() {
    return this.entries();
  }
}

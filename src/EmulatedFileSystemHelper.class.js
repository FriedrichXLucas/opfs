export class EmulatedFileSystemHelper {
  static createDomException(errorName, messageText) {
    return new DOMException(messageText, errorName);
  }

  static validateEntryName(entryName) {
    if (typeof entryName !== "string" || entryName.length === 0) {
      throw new TypeError("Entry name must be a non-empty string.");
    }
    if (entryName === "." || entryName === "..") {
      throw new TypeError("Entry name must not be a relative path segment.");
    }
    if (entryName.includes("/") || entryName.includes("\\")) {
      throw new TypeError("Entry name must not contain path separators.");
    }
  }

  static isNotFoundError(caughtError) {
    return caughtError?.name === "NotFound"
      || caughtError?.name === "NotFoundError"
      || caughtError?.code === "ENOENT";
  }

  static mapToDomException(caughtError, fallbackErrorName) {
    if (caughtError instanceof DOMException) {
      return caughtError;
    }
    if (EmulatedFileSystemHelper.isNotFoundError(caughtError)) {
      return EmulatedFileSystemHelper.createDomException("NotFoundError", "The requested entry was not found.");
    }
    const messageText = caughtError?.message ?? "Unknown file system error.";
    return EmulatedFileSystemHelper.createDomException(fallbackErrorName, messageText);
  }

  static joinPath(parentPath, entryName) {
    return `${parentPath}/${entryName}`;
  }

  static isInternalSwapEntry(entryName) {
    return entryName.startsWith(".opfs-swap-");
  }

  static createSwapFileName() {
    return `.opfs-swap-${crypto.randomUUID()}`;
  }

  static async convertToByteArray(dataInput) {
    if (typeof dataInput === "string") {
      return new TextEncoder().encode(dataInput);
    }
    if (dataInput instanceof Blob) {
      return new Uint8Array(await dataInput.arrayBuffer());
    }
    if (dataInput instanceof ArrayBuffer) {
      return new Uint8Array(dataInput);
    }
    if (ArrayBuffer.isView(dataInput)) {
      return new Uint8Array(dataInput.buffer, dataInput.byteOffset, dataInput.byteLength);
    }
    throw new TypeError("Unsupported data type for write operations.");
  }
}

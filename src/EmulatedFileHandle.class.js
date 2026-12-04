import { EmulatedFileSystemHelper } from "./EmulatedFileSystemHelper.class.js";
import { EmulatedWritableFileStream } from "./EmulatedWritableFileStream.class.js";

export class EmulatedFileHandle {
  #fileName;
  #filePath;
  #parentDirectoryPath;
  #fileSystemAdapter;

  constructor(fileName, filePath, parentDirectoryPath, fileSystemAdapter) {
    this.#fileName = fileName;
    this.#filePath = filePath;
    this.#parentDirectoryPath = parentDirectoryPath;
    this.#fileSystemAdapter = fileSystemAdapter;
  }

  get kind() {
    return "file";
  }

  get name() {
    return this.#fileName;
  }

  getEmulatedPath() {
    return this.#filePath;
  }

  async isSameEntry(otherHandle) {
    return otherHandle instanceof EmulatedFileHandle && otherHandle.getEmulatedPath() === this.#filePath;
  }

  async getFile() {
    try {
      const fileBytes = await this.#fileSystemAdapter.readFileBytes(this.#filePath);
      const fileInformation = await this.#fileSystemAdapter.getFileInformation(this.#filePath);
      return new File([fileBytes], this.#fileName, {
        type: EmulatedFileHandle.guessMimeType(this.#fileName),
        lastModified: fileInformation.lastModified
      });
    } catch (caughtError) {
      throw EmulatedFileSystemHelper.mapToDomException(caughtError, "NotReadableError");
    }
  }

  async createWritable(options = {}) {
    const shouldKeepExistingData = options.keepExistingData === true;
    try {
      return await EmulatedWritableFileStream.create(
        this.#filePath,
        this.#parentDirectoryPath,
        shouldKeepExistingData,
        this.#fileSystemAdapter
      );
    } catch (caughtError) {
      throw EmulatedFileSystemHelper.mapToDomException(caughtError, "NoModificationAllowedError");
    }
  }

  async createSyncAccessHandle() {
    throw EmulatedFileSystemHelper.createDomException(
      "NotSupportedError",
      "Synchronous access handles are not available in the OPFS fallback."
    );
  }

  static guessMimeType(fileName) {
    const dotIndex = fileName.lastIndexOf(".");
    if (dotIndex < 0) {
      return "";
    }
    const extensionName = fileName.slice(dotIndex + 1).toLowerCase();
    const mimeTypeMap = {
      txt: "text/plain",
      json: "application/json",
      html: "text/html",
      js: "text/javascript",
      css: "text/css",
      png: "image/png",
      jpg: "image/jpeg",
      wasm: "application/wasm"
    };
    return mimeTypeMap[extensionName] ?? "";
  }
}

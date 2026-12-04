import { EmulatedFileSystemHelper } from "./EmulatedFileSystemHelper.class.js";

export class EmulatedWritableFileStream {
  #targetPath;
  #swapPath;
  #fileSystemAdapter;
  #byteBuffer;
  #byteLength;
  #cursorPosition;
  #isClosed;

  constructor(targetPath, swapPath, initialBytes, fileSystemAdapter) {
    this.#targetPath = targetPath;
    this.#swapPath = swapPath;
    this.#fileSystemAdapter = fileSystemAdapter;
    this.#byteBuffer = new Uint8Array(initialBytes.length);
    this.#byteBuffer.set(initialBytes);
    this.#byteLength = initialBytes.length;
    this.#cursorPosition = 0;
    this.#isClosed = false;
  }

  static async create(targetPath, parentDirectoryPath, shouldKeepExistingData, fileSystemAdapter) {
    let initialBytes = new Uint8Array(0);
    if (shouldKeepExistingData) {
      const existingKind = await fileSystemAdapter.getEntryKind(targetPath);
      if (existingKind === "file") {
        initialBytes = await fileSystemAdapter.readFileBytes(targetPath);
      }
    }
    const swapFileName = EmulatedFileSystemHelper.createSwapFileName();
    const swapPath = EmulatedFileSystemHelper.joinPath(parentDirectoryPath, swapFileName);
    return new EmulatedWritableFileStream(targetPath, swapPath, initialBytes, fileSystemAdapter);
  }

  get isClosed() {
    return this.#isClosed;
  }

  async write(dataInput) {
    this.#assertOpen();
    if (this.#isWriteCommand(dataInput)) {
      await this.#executeWriteCommand(dataInput);
      return;
    }
    await this.#writeBytesAt(dataInput, this.#cursorPosition);
  }

  async seek(newPosition) {
    this.#assertOpen();
    this.#assertValidPosition(newPosition);
    this.#cursorPosition = newPosition;
  }

  async truncate(newSize) {
    this.#assertOpen();
    this.#assertValidPosition(newSize);
    if (newSize < this.#byteLength) {
      this.#byteBuffer.fill(0, newSize, this.#byteLength);
    } else if (newSize > this.#byteLength) {
      this.#ensureCapacity(newSize);
    }
    this.#byteLength = newSize;
    if (this.#cursorPosition > newSize) {
      this.#cursorPosition = newSize;
    }
  }

  async close() {
    if (this.#isClosed) {
      return;
    }
    try {
      const contentBytes = this.#byteBuffer.slice(0, this.#byteLength);
      await this.#fileSystemAdapter.writeFileBytes(this.#swapPath, contentBytes);
      await this.#fileSystemAdapter.renameFile(this.#swapPath, this.#targetPath);
    } catch (caughtError) {
      await this.#removeSwapFileQuietly();
      throw EmulatedFileSystemHelper.mapToDomException(caughtError, "InvalidModificationError");
    } finally {
      this.#isClosed = true;
      this.#byteBuffer = new Uint8Array(0);
      this.#byteLength = 0;
    }
  }

  async abort() {
    if (this.#isClosed) {
      return;
    }
    this.#isClosed = true;
    this.#byteBuffer = new Uint8Array(0);
    this.#byteLength = 0;
    await this.#removeSwapFileQuietly();
  }

  #isWriteCommand(dataInput) {
    return typeof dataInput === "object"
      && dataInput !== null
      && !(dataInput instanceof Blob)
      && !(dataInput instanceof ArrayBuffer)
      && !ArrayBuffer.isView(dataInput)
      && typeof dataInput.type === "string";
  }

  async #executeWriteCommand(commandObject) {
    if (commandObject.type === "write") {
      const targetPosition = commandObject.position ?? this.#cursorPosition;
      await this.#writeBytesAt(commandObject.data, targetPosition);
      return;
    }
    if (commandObject.type === "seek") {
      await this.seek(commandObject.position);
      return;
    }
    if (commandObject.type === "truncate") {
      await this.truncate(commandObject.size);
      return;
    }
    throw new TypeError("Unknown write command type.");
  }

  async #writeBytesAt(dataInput, startPosition) {
    this.#assertValidPosition(startPosition);
    const byteArray = await EmulatedFileSystemHelper.convertToByteArray(dataInput);
    const endPosition = startPosition + byteArray.length;
    this.#ensureCapacity(endPosition);
    this.#byteBuffer.set(byteArray, startPosition);
    this.#byteLength = Math.max(this.#byteLength, endPosition);
    this.#cursorPosition = endPosition;
  }

  #ensureCapacity(requiredLength) {
    if (requiredLength <= this.#byteBuffer.length) {
      return;
    }
    const newCapacity = Math.max(requiredLength, this.#byteBuffer.length * 2, 64);
    const grownBuffer = new Uint8Array(newCapacity);
    grownBuffer.set(this.#byteBuffer.subarray(0, this.#byteLength));
    this.#byteBuffer = grownBuffer;
  }

  #assertOpen() {
    if (this.#isClosed) {
      throw EmulatedFileSystemHelper.createDomException("InvalidStateError", "The writable stream is already closed.");
    }
  }

  #assertValidPosition(positionValue) {
    if (!Number.isInteger(positionValue) || positionValue < 0) {
      throw new TypeError("Position and size must be non-negative integers.");
    }
  }

  async #removeSwapFileQuietly() {
    try {
      const swapKind = await this.#fileSystemAdapter.getEntryKind(this.#swapPath);
      if (swapKind !== null) {
        await this.#fileSystemAdapter.removeEntry(this.#swapPath, false);
      }
      return true;
    } catch {
      return false;
    }
  }
}

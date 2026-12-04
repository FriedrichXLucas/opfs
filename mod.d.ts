export interface OpfsDirectoryHandle {
  readonly kind: "directory";
  readonly name: string;

  getEmulatedPath(): string;

  isSameEntry(other: OpfsDirectoryHandle | OpfsFileHandle): Promise<boolean>;

  getDirectoryHandle(
    name: string,
    options?: { create?: boolean },
  ): Promise<OpfsDirectoryHandle>;

  getFileHandle(
    name: string,
    options?: { create?: boolean },
  ): Promise<OpfsFileHandle>;

  removeEntry(
    name: string,
    options?: { recursive?: boolean },
  ): Promise<void>;

  resolve(
    possibleDescendantHandle: OpfsDirectoryHandle | OpfsFileHandle,
  ): Promise<string[] | null>;

  entries(): AsyncIterableIterator<
    [string, OpfsDirectoryHandle | OpfsFileHandle]
  >;

  keys(): AsyncIterableIterator<string>;

  values(): AsyncIterableIterator<OpfsDirectoryHandle | OpfsFileHandle>;

  [Symbol.asyncIterator](): AsyncIterableIterator<
    [string, OpfsDirectoryHandle | OpfsFileHandle]
  >;
}

export interface OpfsFileHandle {
  readonly kind: "file";
  readonly name: string;
  getEmulatedPath(): string;
}

export interface OpfsFallbackInstallerOptions {
  persistentDirectoryPath?: string;
}

export default class OpfsFallbackInstaller {
  static isNativeStorageAvailable(): boolean;

  static install(
    options?: OpfsFallbackInstallerOptions,
  ): Promise<OpfsDirectoryHandle>;
}

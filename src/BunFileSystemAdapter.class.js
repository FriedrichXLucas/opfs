export class BunFileSystemAdapter {
  async readFileBytes(filePath) {
    return new Uint8Array(await Bun.file(filePath).arrayBuffer());
  }

  async writeFileBytes(filePath, byteArray) {
    await Bun.write(filePath, byteArray);
  }

  async getEntryKind(entryPath) {
    if (await Bun.file(entryPath).exists()) {
      return "file";
    }
    const parentPath = this.getParentPath(entryPath);
    const entryName = this.getEntryName(entryPath);
    try {
      const scanner = new Bun.Glob("*").scan({ cwd: parentPath, onlyFiles: false, dot: true });
      for await (const scannedName of scanner) {
        if (scannedName === entryName) {
          return "directory";
        }
      }
      return null;
    } catch {
      return null;
    }
  }

  async getFileInformation(filePath) {
    const fileReference = Bun.file(filePath);
    return {
      size: fileReference.size,
      lastModified: fileReference.lastModified
    };
  }

  async listDirectoryEntries(directoryPath) {
    const directoryEntries = [];
    const scanner = new Bun.Glob("*").scan({ cwd: directoryPath, onlyFiles: false, dot: true });
    for await (const entryName of scanner) {
      const isFile = await Bun.file(`${directoryPath}/${entryName}`).exists();
      directoryEntries.push({
        name: entryName,
        kind: isFile ? "file" : "directory"
      });
    }
    return directoryEntries;
  }

  async createDirectory(directoryPath) {
    const nativePath = this.toNativePath(directoryPath);
    await this.runCommand(this.buildCreateDirectoryCommand(nativePath));
  }

  async removeEntry(entryPath, shouldRemoveRecursively) {
    const entryKind = await this.getEntryKind(entryPath);
    if (entryKind === null) {
      const missingError = new Error("The entry does not exist.");
      missingError.code = "ENOENT";
      throw missingError;
    }
    const nativePath = this.toNativePath(entryPath);
    const removeCommand = this.buildRemoveCommand(nativePath, entryKind, shouldRemoveRecursively);
    await this.runCommand(removeCommand);
  }

  async renameFile(sourcePath, targetPath) {
    const sourceBytes = await this.readFileBytes(sourcePath);
    await this.writeFileBytes(targetPath, sourceBytes);
    await this.removeEntry(sourcePath, false);
  }

  async createTemporaryDirectory() {
    const temporaryBasePath = Bun.env.TMPDIR || Bun.env.TEMP || Bun.env.TMP || "/tmp";
    const temporaryDirectoryPath = `${temporaryBasePath}/opfs-fallback-${crypto.randomUUID()}`;
    await this.createDirectory(temporaryDirectoryPath);
    return temporaryDirectoryPath;
  }

  removeEntrySynchronously(entryPath) {
    const nativePath = this.toNativePath(entryPath);
    const removeCommand = this.buildRemoveCommand(nativePath, "directory", true);
    const spawnedProcess = Bun.spawnSync(removeCommand, { stdout: "ignore", stderr: "ignore" });
    return spawnedProcess.exitCode === 0;
  }

  async runCommand(commandArray) {
    const spawnedProcess = Bun.spawn(commandArray, { stdout: "ignore", stderr: "ignore" });
    const exitCode = await spawnedProcess.exited;
    if (exitCode !== 0) {
      throw new Error(`Command failed with exit code ${exitCode}.`);
    }
  }

  buildCreateDirectoryCommand(nativePath) {
    if (process.platform === "win32") {
      return ["cmd", "/c", "mkdir", nativePath];
    }
    return ["mkdir", "-p", nativePath];
  }

  buildRemoveCommand(nativePath, entryKind, shouldRemoveRecursively) {
    const isWindows = process.platform === "win32";
    if (entryKind === "file") {
      return isWindows ? ["cmd", "/c", "del", "/f", "/q", nativePath] : ["rm", "-f", nativePath];
    }
    if (shouldRemoveRecursively) {
      return isWindows ? ["cmd", "/c", "rmdir", "/s", "/q", nativePath] : ["rm", "-rf", nativePath];
    }
    return isWindows ? ["cmd", "/c", "rmdir", nativePath] : ["rmdir", nativePath];
  }

  toNativePath(entryPath) {
    return process.platform === "win32" ? entryPath.replaceAll("/", "\\") : entryPath;
  }

  getParentPath(entryPath) {
    const separatorIndex = entryPath.lastIndexOf("/");
    return separatorIndex <= 0 ? "/" : entryPath.slice(0, separatorIndex);
  }

  getEntryName(entryPath) {
    return entryPath.slice(entryPath.lastIndexOf("/") + 1);
  }
}

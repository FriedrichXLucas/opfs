export class DenoFileSystemAdapter {
  async readFileBytes(filePath) {
    return await Deno.readFile(filePath);
  }

  async writeFileBytes(filePath, byteArray) {
    await Deno.writeFile(filePath, byteArray);
  }

  async getEntryKind(entryPath) {
    try {
      const statInformation = await Deno.stat(entryPath);
      return statInformation.isDirectory ? "directory" : "file";
    } catch (caughtError) {
      if (caughtError instanceof Deno.errors.NotFound) {
        return null;
      }
      throw caughtError;
    }
  }

  async getFileInformation(filePath) {
    const statInformation = await Deno.stat(filePath);
    return {
      size: statInformation.size,
      lastModified: statInformation.mtime?.getTime() ?? Date.now()
    };
  }

  async listDirectoryEntries(directoryPath) {
    const directoryEntries = [];
    for await (const directoryEntry of Deno.readDir(directoryPath)) {
      directoryEntries.push({
        name: directoryEntry.name,
        kind: directoryEntry.isDirectory ? "directory" : "file"
      });
    }
    return directoryEntries;
  }

  async createDirectory(directoryPath) {
    await Deno.mkdir(directoryPath, { recursive: true });
  }

  async removeEntry(entryPath, shouldRemoveRecursively) {
    await Deno.remove(entryPath, { recursive: shouldRemoveRecursively });
  }

  async renameFile(sourcePath, targetPath) {
    await Deno.rename(sourcePath, targetPath);
  }

  async createTemporaryDirectory() {
    return await Deno.makeTempDir({ prefix: "opfs-fallback-" });
  }

  removeEntrySynchronously(entryPath) {
    try {
      Deno.removeSync(entryPath, { recursive: true });
      return true;
    } catch {
      return false;
    }
  }
}

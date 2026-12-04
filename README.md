# OPFS

[![License](https://img.shields.io/badge/License-Fair-brightgreen.svg)](https://opensource.org/license/fair)

OPFS helps you to emulate the Origin private file system features that are usally used in browsers via deno and bun.
That increase the compability to run browser only libarys also with deno/bun.

## Usage

```javascript
import OpfsFallbackInstaller from "./src/OpfsFallbackInstaller.class.js";

await OpfsFallbackInstaller.install({ persistentDirectoryPath: "./test" });
```

or with temporary directory

```javascript
import OpfsFallbackInstaller from "./src/OpfsFallbackInstaller.class.js";

await OpfsFallbackInstaller.install();
```
import fs from 'node:fs';
import path from 'node:path';

const version = process.argv[2];
const versionCode = process.argv[3];

if (!version || !/^\d+\.\d+\.\d+$/.test(version)) {
  console.error(`Invalid semver version: ${version}`);
  process.exit(1);
}

const root = process.cwd();

function replaceInFile(relPath, replacer) {
  const fullPath = path.join(root, relPath);
  if (!fs.existsSync(fullPath)) {
    console.warn(`Skip missing file: ${relPath}`);
    return;
  }
  const before = fs.readFileSync(fullPath, 'utf8');
  const after = replacer(before);
  if (after !== before) {
    fs.writeFileSync(fullPath, after, 'utf8');
    console.log(`Updated ${relPath} -> ${version}${versionCode ? ` (code ${versionCode})` : ''}`);
  } else {
    console.log(`No change in ${relPath}`);
  }
}

// 1. package.json
replaceInFile('package.json', (content) =>
  content.replace(/("version"\s*:\s*")[^"]+(")/, `$1${version}$2`)
);

// 2. src/services/updateService.ts
replaceInFile('src/services/updateService.ts', (content) =>
  content.replace(/(export const CURRENT_VERSION\s*=\s*['"])[^'"]+(['"])/, `$1${version}$2`)
);

// 3. public/sw.js
replaceInFile('public/sw.js', (content) =>
  content.replace(/(const CACHE_NAME\s*=\s*['"]zhiwei-notebook-v)[^'"]+(['"])/, `$1${version}$2`)
);

// 4. android/app/build.gradle
replaceInFile('android/app/build.gradle', (content) => {
  let next = content.replace(/(versionName\s+['"])[^'"]+(['"])/, `$1${version}$2`);
  if (versionCode && /^\d+$/.test(versionCode)) {
    next = next.replace(/(versionCode\s+)\d+/, `$1${versionCode}`);
  }
  return next;
});

// 5. windows-app/ZhiWeiNote.csproj
replaceInFile('windows-app/ZhiWeiNote.csproj', (content) =>
  content.replace(/(<Version>)[^<]+(<\/Version>)/, `$1${version}$2`)
);

// 6. windows-app/Program.cs (bundle extraction folder)
replaceInFile('windows-app/Program.cs', (content) =>
  content.replace(/"Bundle_v[^"]+"/, `"Bundle_v${version.replaceAll('.', '_')}"`)
);

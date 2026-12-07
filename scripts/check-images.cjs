/**
 * Checks that config and disk agree about the photos.
 *
 * Plain JS on purpose: the self-test compiles without node types, and this
 * needs the filesystem. Two failures it catches, both of which have actually
 * happened here: a path in reactions.ts with no file behind it (renaming
 * open-palm.jpg and forgetting the config), and a photo left in
 * public/reactions that no reaction points at any more.
 */
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const config = fs.readFileSync(path.join(root, 'src/config/reactions.ts'), 'utf8');
const dir = path.join(root, 'public/reactions');

const referenced = [...config.matchAll(/'reactions\/([^']+)'/g)].map((m) => m[1]);
const onDisk = fs.readdirSync(dir).filter((f) => /\.(jpg|jpeg|png|webp)$/i.test(f));

let failures = 0;
const fail = (msg) => {
  console.log(`  FAIL ${msg}`);
  failures += 1;
};
const ok = (msg) => console.log(`  ok   ${msg}`);

const missing = referenced.filter((f) => !onDisk.includes(f));
missing.length ? fail(`config points at files that do not exist: ${missing.join(', ')}`)
               : ok(`all ${referenced.length} referenced photos exist on disk`);

// A leftover photo only wastes disk, so it warns rather than fails. A missing
// one breaks a reaction, so that one fails.
const orphans = onDisk.filter((f) => !referenced.includes(f));
orphans.length ? console.log(`  warn nothing points at these any more, safe to delete: ${orphans.join(', ')}`)
               : ok('no orphaned photos in public/reactions');

const dupes = referenced.filter((f, i) => referenced.indexOf(f) !== i);
dupes.length ? fail(`the same photo is listed twice: ${[...new Set(dupes)].join(', ')}`)
             : ok('no photo is listed in more than one pool');

if (failures > 0) {
  console.log(`\n${failures} image check(s) failed\n`);
  process.exit(1);
}
console.log('');

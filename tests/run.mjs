// Lance tous les tests du moteur et des modules (sans dépendance externe).
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const files = ['events.test.mjs', 'scores.test.mjs', 'profiles.test.mjs', 'audio.test.mjs', 'game.test.mjs'];
let failed = 0;
for (const file of files) {
  console.log(`\n=== ${file}`);
  const result = spawnSync(process.execPath, [path.join(here, file)], { cwd: root, stdio: 'inherit' });
  if (result.status !== 0) {
    failed += 1;
    console.error(`ÉCHEC ${file} (code ${result.status})`);
  }
}
console.log(failed ? `\n${failed} fichier(s) de test en échec.` : '\nTous les tests sont passés.');
process.exit(failed ? 1 : 0);

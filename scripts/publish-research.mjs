import { mkdirSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';

const source = 'docs/research';
const destination = join('dist', source);
mkdirSync(destination, { recursive: true });
for (const file of ['web-economics.html', 'web-pilot.html', 'web-business-review.md', 'web-business-validation.md', 'classroom-model.md', 'web-pilot-template.json']) {
  copyFileSync(join(source, file), join(destination, file));
}

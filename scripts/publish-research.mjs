import { mkdirSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';

const source = 'docs/research';
const destination = join('dist', source);
mkdirSync(destination, { recursive: true });
for (const file of [
  'web-economics.html', 'web-pilot.html', 'web-business-review.md', 'web-business-validation.md',
  'classroom-model.md', 'web-pilot-template.json', 'global-research-method.md',
  'global-competitor-review.md', 'global-competitor-evidence.tsv', 'global-store-followup.tsv',
  'global-search-log.csv', 'global-app-candidates.csv', 'global-search-summary.json',
  'global-store-version-audit.csv', 'global-source-link-check.csv', 'global-evidence-summary.json',
  'global-android-review.md', 'global-android-candidates.csv', 'global-android-reviewed.tsv',
  'global-android-search-log.csv', 'global-store-followup-metadata.csv',
  'completion-decision.md', 'partner-feed-pilot.md', 'partner-feed-template.csv',
]) {
  copyFileSync(join(source, file), join(destination, file));
}

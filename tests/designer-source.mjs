/* Combined designer source for tests that used to scrape the inline engine
   out of designer.html. The engine now lives in designer-app.js so the page
   can paint first; these tests still need both files. */
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

export const REPO = join(dirname(fileURLToPath(import.meta.url)), '..');
export const DESIGNER_HTML = readFileSync(join(REPO, 'designer.html'), 'utf8');
export const DESIGNER_APP = existsSync(join(REPO, 'designer-app.js'))
  ? readFileSync(join(REPO, 'designer-app.js'), 'utf8')
  : '';
export const DESIGNER_SOURCE = DESIGNER_HTML + '\n' + DESIGNER_APP;

// npm run batch -- --help. The work is in app/batch.mjs, which the desktop app's command line uses too.
import { batch } from '../app/batch.mjs'; batch(process.argv.slice(2));

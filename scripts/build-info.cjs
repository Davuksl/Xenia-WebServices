const { execFileSync } = require('node:child_process');
const { writeFileSync } = require('node:fs');

let commit = process.env.RENDER_GIT_COMMIT || process.env.HEROKU_BUILD_COMMIT;
if (!commit) {
  try {
    commit = execFileSync('git', ['rev-parse', 'HEAD'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    // Source archives may have no Git metadata.
  }
}
writeFileSync('dist/build-info.json', JSON.stringify({
  commit,
  builtAt: new Date().toISOString(),
}));

// scripts/kill-all.js
// Stops the named Pharmacy PMS app before packaging.
//
// Usage: node scripts/kill-all.js
// This is called automatically before builds via the "kill:all" script.

const { execSync } = require('child_process');

if (process.platform === 'win32') {
  try {
    execSync('taskkill /F /T /IM "Pharmacy PMS.exe" 2>nul', { stdio: 'ignore' });
    console.log('Stopped Pharmacy PMS');
  } catch {
    console.log('Pharmacy PMS is not running');
  }
}

console.log('Process cleanup complete');
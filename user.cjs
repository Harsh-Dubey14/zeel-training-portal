const fs = require('node:fs');
const bcrypt = require('bcryptjs');
const password = require('@inquirer/password').default;
const file = require('node:path').join(__dirname, 'deploy', 'credentials.htpasswd');

function addUser(name, secret, target = file) {
  if (!name || !/^[a-zA-Z0-9_.@-]{1,128}$/.test(name)) throw Error('Supply a valid username.');
  if (secret.length < 12 || bcrypt.truncates(secret)) throw Error('Use at least 12 characters and at most 72 UTF-8 bytes.');
  const hash = bcrypt.hashSync(secret, 12);
  const fd = fs.openSync(target, 'a+', 0o600);
  try {
    const current = fs.readFileSync(fd, 'utf8');
    if (current.split(/\r?\n/).some(line => line.startsWith(name + ':'))) throw Error('Username already exists.');
    const prefix = current && !current.endsWith('\n') ? '\n' : '';
    fs.writeSync(fd, prefix + name + ':' + hash + '\n');
  } finally {
    fs.closeSync(fd);
  }
}

async function main() {
  const name = process.argv[2];
  if (!name) throw Error('Usage: npm run user:add -- username');
  const secret = await password({ message: 'New password' });
  if (secret !== await password({ message: 'Confirm password' })) throw Error('Passwords differ.');
  addUser(name, secret);
  console.log('Account created.');
}
if (require.main === module) main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
module.exports = { file, addUser };

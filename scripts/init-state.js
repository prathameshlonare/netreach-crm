const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOTDIR = path.join(__dirname, '..');
const personalDataPath = path.join(ROOTDIR, 'js', 'personal-data.js');
const crmDataPath = path.join(ROOTDIR, 'js', 'crm-data.js');
const targetFile = fs.existsSync(personalDataPath) ? personalDataPath : crmDataPath;
const content = fs.readFileSync(targetFile, 'utf8');

const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(content, sandbox);

const rawContacts = sandbox.window.PERSONAL_CONTACTS || sandbox.INITIAL_CONTACTS || [];
let contacts = rawContacts.map(c => ({
  id: c.id,
  name: c.name || '',
  role: c.role || '',
  headline: c.headline || '',
  company: c.company || '',
  tier: c.tier || 3,
  signal: c.signal || '',
  notes: c.notes || '',
  status: c.status || 'not_contacted',
  templateUsed: c.templateUsed || '',
  firstContactDate: c.firstContactDate || '',
  lastMessageDate: c.lastMessageDate || '',
  followUpDate: c.followUpDate || '',
  followUpSent: c.followUpSent || false,
  replyReceived: c.replyReceived || false,
  replyDetails: c.replyDetails || '',
  history: c.history || []
}));

// Refuse to clobber a live state file. Pass --force only when you mean
// to rebuild NETWORKING-STATE.json from the seed contacts.
const outPath = path.join(ROOTDIR, 'NETWORKING-STATE.json');
if (fs.existsSync(outPath) && !process.argv.includes('--force')) {
  console.log('Refusing to overwrite existing NETWORKING-STATE.json. Delete it first, or pass --force.');
  process.exit(1);
}

const templatePath = path.join(ROOTDIR, 'config', 'state.example.json');
const state = JSON.parse(fs.readFileSync(templatePath, 'utf8'));
state.contacts = contacts;
state.stats.totalConnections = contacts.length;
state.stats.totalContacts = contacts.length;
state.lastSessionDate = new Date().toLocaleDateString('en-CA');

fs.writeFileSync(outPath, JSON.stringify(state, null, 2));
console.log('Created NETWORKING-STATE.json with ' + contacts.length + ' contacts');

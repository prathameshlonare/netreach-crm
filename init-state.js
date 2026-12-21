const fs = require('fs');
const path = require('path');
const vm = require('vm');

const personalDataPath = path.join(__dirname, 'js', 'personal-data.js');
const crmDataPath = path.join(__dirname, 'js', 'crm-data.js');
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

const state = {
  version: '1.0',
  lastSessionDate: '2026-08-27',
  dailyMessageCap: 5,
  followUpAfterDays: 5,
  stats: {
    totalConnections: contacts.length,
    totalMessaged: 0,
    totalReplied: 0,
    totalClosed: 0,
    responseRate: 0
  },
  dailyLog: {},
  contacts: contacts,
  pendingOutreach: [],
  followUpQueue: [],
  todayMessageCount: 0
};

const outPath = path.join(__dirname, 'NETWORKING-STATE.json');
fs.writeFileSync(outPath, JSON.stringify(state, null, 2));
console.log('Created NETWORKING-STATE.json with ' + contacts.length + ' contacts');

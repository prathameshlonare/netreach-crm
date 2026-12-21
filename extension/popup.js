// Networking CRM Extension Popup Logic
// v3: Server status, daily quota, and quick links only. Profile sync moved
// into the CRM Intake modal (content.js renderProfileSyncModal) — the popup
// closed the moment focus left it and was too cramped to type into.
document.addEventListener('DOMContentLoaded', () => {
  const dot = document.getElementById('server-dot');
  const serverText = document.getElementById('server-text');
  const statContacts = document.getElementById('stat-contacts');
  const statMessaged = document.getElementById('stat-messaged');
  const quotaVal = document.getElementById('quota-val');

  // 1. Check today's deep check quota from chrome.storage (Local timezone aligned)
  const todayKey = 'sync_checks_' + new Date().toLocaleDateString('en-CA');
  if (chrome?.storage?.local) {
    chrome.storage.local.get([todayKey], (result) => {
      quotaVal.textContent = `${result[todayKey] || 0} / 10 used`;
    });
  }

  // 2. Ping CRM backend server at localhost:3001
  fetch('http://localhost:3001/api/state', { cache: 'no-store' })
    .then(res => {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    })
    .then(data => {
      dot.className = 'dot online';
      serverText.textContent = 'Online';
      if (data?.stats) {
        statContacts.textContent = data.stats.totalContacts || (data.contacts ? data.contacts.length : 0);
        statMessaged.textContent = data.stats.totalMessaged || 0;
      }
    })
    .catch(() => {
      dot.className = 'dot offline';
      serverText.textContent = 'Offline (Port 3001)';
      statContacts.textContent = '-';
      statMessaged.textContent = '-';
    });
});

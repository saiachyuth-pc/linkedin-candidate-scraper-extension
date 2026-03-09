const PROFILE_STORAGE_KEY = 'linkedin_collected_profiles';

async function loadProfiles() {
  const result = await chrome.storage.local.get([PROFILE_STORAGE_KEY]);
  const profiles = result[PROFILE_STORAGE_KEY] || [];
  renderProfiles(profiles);
}

function renderProfiles(profiles) {
  const listEl = document.getElementById('profileList');
  const emptyState = document.getElementById('emptyState');

  listEl.querySelectorAll('.profile-card, .profile-count').forEach((el) => el.remove());

  if (profiles.length === 0) {
    emptyState.style.display = 'block';
    return;
  }

  emptyState.style.display = 'none';

  const countEl = document.createElement('div');
  countEl.className = 'profile-count';
  countEl.textContent = `${profiles.length} profile${profiles.length === 1 ? '' : 's'} collected`;
  listEl.appendChild(countEl);

  profiles.forEach((p) => {
    const card = document.createElement('div');
    card.className = 'profile-card';
    card.innerHTML = `
      <div class="profile-name">${escapeHtml(p.name || 'Unknown')}</div>
      ${p.headline ? `<div class="profile-headline">${escapeHtml(p.headline)}</div>` : ''}
      ${p.location ? `<div class="profile-meta">📍 ${escapeHtml(p.location)}</div>` : ''}
      ${p.url ? `<a class="profile-link" href="${p.url}" target="_blank">View profile →</a>` : ''}
    `;
    listEl.appendChild(card);
  });
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function profilesToCSV(profiles) {
  const headers = [
    'Name',
    'Headline',
    'Location',
    'Current Title',
    'Current Company',
    'About',
    'Experience JSON',
    'Education JSON',
    'Skills',
    'Sections JSON',
    'URL',
    'Collected At',
  ];

  const rows = profiles.map((p) => {
    const experienceJson = JSON.stringify(p.experience || []).replace(/"/g, '""');
    const educationJson = JSON.stringify(p.education || []).replace(/"/g, '""');
    const sectionsJson = JSON.stringify(p.sections || []).replace(/"/g, '""');
    const skillsJoined = (p.skills || []).join('; ');

    const values = [
      p.name || '',
      p.headline || '',
      p.location || '',
      p.currentTitle || '',
      p.currentCompany || '',
      (p.about || '').replace(/"/g, '""').replace(/\n/g, ' '),
      experienceJson,
      educationJson,
      skillsJoined.replace(/"/g, '""'),
      sectionsJson,
      p.url || '',
      p.collectedAt || '',
    ];

    return values.map((v) => `"${v}"`).join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}

async function exportCSV() {
  const result = await chrome.storage.local.get([PROFILE_STORAGE_KEY]);
  const profiles = result[PROFILE_STORAGE_KEY] || [];
  if (profiles.length === 0) {
    alert('No profiles to export');
    return;
  }
  const csv = profilesToCSV(profiles);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `linkedin-profiles-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

async function clearAll() {
  if (!confirm('Delete all collected profiles?')) return;
  await chrome.storage.local.set({ [PROFILE_STORAGE_KEY]: [] });
  loadProfiles();
}

async function collectCurrentPage() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url?.includes('linkedin.com/in/')) {
    alert('Open a LinkedIn profile page first (linkedin.com/in/username)');
    return;
  }
  try {
    const response = await chrome.tabs.sendMessage(tab.id, { action: 'collectNow' });
    if (response?.success) {
      loadProfiles();
      alert('Profile collected!');
    } else {
      alert('Could not collect. Try refreshing the page.');
    }
  } catch {
    alert('Could not collect. Make sure you\'re on a LinkedIn profile and refresh the page.');
  }
}

document.getElementById('collectBtn').addEventListener('click', collectCurrentPage);
document.getElementById('exportBtn').addEventListener('click', exportCSV);
document.getElementById('clearBtn').addEventListener('click', clearAll);

loadProfiles();

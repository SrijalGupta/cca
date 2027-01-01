const DEFAULT_UNITS = [101, 102, 103, 104, 105].map((id) => ({ id, active: true }));
const HISTORY_KEY = 'rescuelink.activity.v2';
let units = DEFAULT_UNITS.map((unit) => ({ ...unit }));
let events = loadHistory();
let relayCurrent = false;
let latestData = null;
const $ = (id) => document.getElementById(id);

function loadHistory() {
  try { const saved = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]'); return Array.isArray(saved) ? saved.slice(0, 100) : []; }
  catch { return []; }
}
function saveHistory() { try { localStorage.setItem(HISTORY_KEY, JSON.stringify(events.slice(0, 100))); } catch { /* Browser storage can be disabled. */ } }
function escapeHtml(value) { return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]); }
function setNotice(message, kind = 'info') { $('notice').textContent = message; $('notice').className = `notice ${kind}`; }
function record(title, kind = 'info') {
  events.unshift({ title, kind, at: new Date().toISOString() });
  events = events.slice(0, 100); saveHistory(); renderHistory();
}
function formatTime(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Time unavailable' : date.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
}

async function requestAction(action, id = 0, position = 0) {
  const response = await fetch('/api/action', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, id, position, units }),
  });
  let data;
  try { data = await response.json(); }
  catch { throw new Error(`Server returned an unreadable response (${response.status}).`); }
  if (!response.ok) throw new Error(data.error || 'Network request failed.');
  units = data.units;
  relayCurrent = data.relayCurrent;
  latestData = data;
  render(data);
  return data;
}
function renderTopology() {
  $('networkCanvas').innerHTML = units.length ? units.map((unit, index) => {
    const next = units[index + 1];
    const connector = next ? `<div class="connector ${unit.active && next.active ? '' : 'broken'}" title="Original connection ${unit.id} → ${next.id}${unit.active && next.active ? '' : ' · broken'}"></div>` : '';
    return `<div class="node-wrap"><div class="node ${unit.active ? '' : 'failed'}"><strong>${unit.id}</strong><small>${unit.active ? 'ACTIVE' : 'FAILED'}</small></div>${connector}</div>`;
  }).join('') : '<span class="empty-route">No rescue units registered.</span>';

  const route = relayCurrent ? units.filter((unit) => unit.active) : [];
  if (!relayCurrent) {
    $('routeCanvas').innerHTML = '<span class="empty-route">Path is stale. Restore communication to rebuild it.</span>';
    $('routeStatus').textContent = 'Rebuild required';
  } else if (!route.length) {
    $('routeCanvas').innerHTML = '<span class="empty-route">No active rescue units are available.</span>';
    $('routeStatus').textContent = 'No active route';
  } else {
    $('routeCanvas').innerHTML = route.map((unit, index) => {
      const next = route[index + 1];
      const here = units.findIndex((item) => item.id === unit.id);
      const nextIndex = next ? units.findIndex((item) => item.id === next.id) : -1;
      const bypass = next && nextIndex > here + 1;
      const connector = next ? `<div class="connector ${bypass ? 'bypass' : ''}" title="${bypass ? 'Bypass connection' : 'Operational connection'}: ${unit.id} → ${next.id}"></div>` : '';
      return `<div class="node-wrap"><div class="node"><strong>${unit.id}</strong><small>RELAY</small></div>${connector}</div>`;
    }).join('');
    $('routeStatus').textContent = `${route.length} active relay${route.length === 1 ? '' : 's'} connected`;
  }
  $('routeTitle').textContent = relayCurrent ? 'Operational communication path' : 'Operational path needs rebuilding';
  $('routeHint').textContent = relayCurrent ? 'Amber links bypass failed units in the original deployment.' : 'Restore communication to rebuild relayNext links.';
}
function renderUnits() {
  $('unitCountLabel').textContent = `${units.length} ${units.length === 1 ? 'unit' : 'units'}`;
  $('unitList').innerHTML = units.length ? units.map((unit) => `<div class="unit-row">
    <div class="unit-info"><div class="unit-symbol ${unit.active ? '' : 'failed'}">${unit.active ? '✓' : '!'}</div><div><strong>Rescue Unit ${unit.id}</strong><small>${unit.active ? 'Operational' : 'Failure detected'}</small></div></div>
    <div class="unit-actions"><button class="action-btn ${unit.active ? 'fail' : 'recover'}" data-action="${unit.active ? 'fail' : 'recover'}" data-id="${unit.id}">${unit.active ? 'Simulate failure' : 'Recover'}</button><button class="action-btn delete" data-action="delete" data-id="${unit.id}" aria-label="Delete unit ${unit.id}">Delete</button></div>
  </div>`).join('') : '<div class="empty-history">No units registered. Add a unit to get started.</div>';
  $('unitList').querySelectorAll('[data-action]').forEach((button) => button.addEventListener('click', () => operate(button.dataset.action, Number(button.dataset.id))));
}
function renderHistory() {
  $('activityList').innerHTML = events.length ? events.map((event) => `<article class="activity-item"><div class="activity-icon ${escapeHtml(event.kind)}">${event.kind === 'failure' ? '!' : event.kind === 'recovery' ? '↻' : event.kind === 'delete' ? '−' : event.kind === 'add' ? '+' : event.kind === 'restore' ? '✓' : '•'}</div><div><strong>${escapeHtml(event.title)}</strong><small>${escapeHtml(formatTime(event.at))}</small></div></article>`).join('') : '<div class="empty-history">No activity recorded yet.</div>';
}
function render(data = latestData) {
  const active = units.filter((unit) => unit.active).length;
  const failed = units.length - active;
  let broken = 0;
  for (let index = 0; index < units.length - 1; index += 1) if (!units[index].active || !units[index + 1].active) broken += 1;
  let bypass = 0;
  if (relayCurrent) for (let index = 0; index < units.length - 1; index += 1) {
    if (units[index].active && units.slice(index + 1).find((unit) => unit.active)?.id !== units[index + 1]?.id) bypass += 1;
  }
  const recovery = units.length ? Math.round(active * 100 / units.length) : 100;
  $('totalCount').textContent = units.length;
  $('activeCount').textContent = active;
  $('failedCount').textContent = failed;
  $('brokenCount').textContent = data?.broken ?? broken;
  $('failedSummary').textContent = failed ? units.filter((unit) => !unit.active).map((unit) => unit.id).join(', ') : 'None';
  $('brokenSummary').textContent = data?.broken ?? broken;
  $('bypassCount').textContent = data?.bypass ?? bypass;
  $('recoveryPercent').textContent = `${data?.recoveryPercent ?? recovery}%`;
  $('recoveryBar').style.width = `${data?.recoveryPercent ?? recovery}%`;
  $('pathStatus').textContent = relayCurrent ? (active ? 'Operational' : 'No active units') : 'Needs rebuild';
  $('relayCount').textContent = relayCurrent ? active : 'Stale';
  $('overallStatus').className = `status-pill ${failed ? 'warning' : ''}`;
  $('overallStatus').innerHTML = `<i></i>${failed ? 'Network attention required' : 'All systems operational'}`;
  $('healthBadge').className = `health-badge ${failed ? 'warning' : ''}`;
  $('healthBadge').textContent = failed ? `${failed} failed` : 'Healthy';
  renderTopology(); renderUnits(); renderHistory();
}
async function operate(action, id = 0, position = 0) {
  try {
    const result = await requestAction(action, id, position);
    const success = !/not found|already|rejected|must be|positive/i.test(result.message);
    const labels = { add: 'add', insert: 'add', delete: 'delete', fail: 'failure', recover: 'recovery', restore: 'restore' };
    if (labels[action] && success) record(result.message, labels[action]);
    setNotice(result.message, success ? (action === 'fail' ? 'warning' : 'success') : 'error');
    return result;
  } catch (error) { setNotice(error.message, 'error'); return null; }
}

$('addForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const id = Number($('unitId').value);
  const rawPosition = $('unitPosition').value.trim();
  const position = rawPosition ? Number(rawPosition) : 0;
  if (!Number.isInteger(id) || id <= 0 || id > 2147483647) return setNotice('Enter a whole unit ID from 1 to 2,147,483,647.', 'error');
  if (rawPosition && (!Number.isInteger(position) || position < 1 || position > units.length + 1)) return setNotice(`Position must be a whole number from 1 to ${units.length + 1}.`, 'error');
  const result = await operate(rawPosition ? 'insert' : 'add', id, position);
  if (result && !/rejected|positive|must be/i.test(result.message)) { $('unitId').value = ''; $('unitPosition').value = ''; }
});
$('searchForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const id = Number($('searchId').value);
  if (!Number.isInteger(id) || id <= 0 || id > 2147483647) return setNotice('Enter a whole unit ID from 1 to 2,147,483,647.', 'error');
  const result = await operate('search', id);
  if (result) { record(result.message, 'search'); setNotice(result.message, result.found ? 'success' : 'error'); }
});
async function restore() { await operate('restore'); }
$('restoreBtn').addEventListener('click', restore);
$('restoreBtnSecondary').addEventListener('click', restore);
$('clearHistoryBtn').addEventListener('click', () => { events = []; saveHistory(); renderHistory(); setNotice('Activity history cleared.', 'info'); });
$('resetDemoBtn').addEventListener('click', async () => {
  units = DEFAULT_UNITS.map((unit) => ({ ...unit }));
  const result = await operate('init');
  if (result) { record('Demo network reset to five active rescue units.', 'info'); setNotice('Demo network reset.', 'success'); }
});
$('saveBtn').addEventListener('click', () => {
  const payload = { format: 'rescuelink-network', version: 1, savedAt: new Date().toISOString(), units, events };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const href = URL.createObjectURL(blob);
  const link = document.createElement('a'); link.href = href; link.download = 'rescuelink-network.json'; link.click(); URL.revokeObjectURL(href);
  record(`Network saved to rescuelink-network.json (${units.length} units).`, 'info');
  setNotice('Network file downloaded.', 'success');
});
$('loadBtn').addEventListener('click', () => $('loadFile').click());
$('loadFile').addEventListener('change', async (event) => {
  const file = event.target.files?.[0]; if (!file) return;
  let previous = null;
  try {
    const payload = JSON.parse(await file.text());
    if (!payload || payload.format !== 'rescuelink-network' || !Array.isArray(payload.units)) throw new Error('Choose a RescueLink network JSON file.');
    const ids = new Set();
    const imported = payload.units.map((unit) => {
      const id = Number(unit.id);
      if (!Number.isInteger(id) || id <= 0 || id > 2147483647 || ids.has(id) || typeof unit.active !== 'boolean') throw new Error('The file has invalid or duplicate unit data.');
      ids.add(id); return { id, active: unit.active };
    });
    previous = units;
    units = imported;
    const result = await requestAction('init');
    if (Array.isArray(payload.events)) { events = payload.events.filter((item) => item && typeof item.title === 'string').slice(0, 100); saveHistory(); }
    record(`Network loaded from ${file.name} (${units.length} units).`, 'info');
    setNotice(`Loaded ${units.length} rescue units from ${file.name}.`, 'success');
  } catch (error) { if (previous) { units = previous; render(); } setNotice(error.message || 'Could not load network file.', 'error'); }
  finally { event.target.value = ''; }
});

(async () => {
  try { const result = await requestAction('init'); if (!events.length) record(`Network initialized with ${units.length} rescue units.`, 'info'); setNotice(result.message, 'success'); }
  catch (error) { $('overallStatus').className = 'status-pill error'; $('overallStatus').textContent = 'Backend unavailable'; setNotice(error.message, 'error'); render(); }
})();

function send(res, status, value) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(value));
}

export default function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return send(res, 405, { error: 'Method not allowed.' });
  }
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    if (!body || !Array.isArray(body.units) || body.units.length > 10000) {
      return send(res, 400, { error: 'A valid units array is required.' });
    }
    const action = String(body.action || '');
    const id = Number(body.id) || 0;
    const position = Number(body.position) || 0;
    const units = body.units.map((unit) => ({ id: Number(unit.id), active: unit.active === true }));
    if (units.some((unit) => !Number.isInteger(unit.id) || unit.id <= 0 || unit.id > 2147483647) || new Set(units.map((unit) => unit.id)).size !== units.length) {
      return send(res, 400, { error: 'Unit IDs must be unique positive 32-bit integers.' });
    }
    if (!Number.isInteger(id) || id < 0 || id > 2147483647) return send(res, 400, { error: 'The requested unit ID is invalid.' });

    let message = 'Network state loaded.';
    let found = false;
    let foundActive = false;
    const targetIndex = units.findIndex((unit) => unit.id === id);
    const target = targetIndex < 0 ? null : units[targetIndex];
    let relayCurrent = false;
    if (action === 'init') { relayCurrent = true; message = 'Network ready.'; }
    else if (action === 'add' || action === 'insert') {
      if (id <= 0) message = 'Enter a positive unit ID.';
      else if (target) message = 'Duplicate unit ID. Addition rejected.';
      else if (action === 'insert' && (position < 1 || position > units.length + 1 || !Number.isInteger(position))) message = `Position must be between 1 and ${units.length + 1}.`;
      else {
        const unit = { id, active: true };
        if (action === 'add') { units.push(unit); message = `Rescue Unit ${id} added successfully.`; }
        else { units.splice(position - 1, 0, unit); message = `Rescue Unit ${id} inserted at position ${position}.`; }
      }
    } else if (action === 'delete') {
      if (!target) message = 'Rescue unit not found.';
      else { units.splice(targetIndex, 1); message = `Rescue Unit ${id} deleted.`; }
    } else if (action === 'search') {
      found = Boolean(target); foundActive = Boolean(target?.active);
      message = target ? `Rescue Unit ${id} found.` : 'Rescue unit not found.';
    } else if (action === 'fail') {
      if (!target) message = 'Rescue unit not found.';
      else if (!target.active) message = 'Unit has already failed.';
      else { target.active = false; message = `Failure detected at Rescue Unit ${id}.`; }
    } else if (action === 'recover') {
      if (!target) message = 'Rescue unit not found.';
      else if (target.active) message = 'Unit is already active.';
      else { target.active = true; relayCurrent = true; message = `Rescue Unit ${id} recovered successfully.`; }
    } else if (action === 'restore') {
      relayCurrent = true;
      message = units.some((unit) => unit.active) ? 'Communication restored successfully.' : 'No active rescue units available.';
    }

    const originalPath = units.map((unit) => unit.id);
    const relayPath = relayCurrent ? units.filter((unit) => unit.active).map((unit) => unit.id) : [];
    const active = units.filter((unit) => unit.active).length;
    const failed = units.length - active;
    let broken = 0;
    for (let i = 0; i < units.length - 1; i += 1) if (!units[i].active || !units[i + 1].active) broken += 1;
    let bypass = 0;
    if (relayCurrent) for (let i = 0; i < relayPath.length - 1; i += 1) {
      const currentIndex = units.findIndex((unit) => unit.id === relayPath[i]);
      if (units[currentIndex + 1]?.id !== relayPath[i + 1]) bypass += 1;
    }
    return send(res, 200, { message, found, foundActive, units, originalPath, relayPath, relayCurrent, total: units.length,
      active, failed, broken, bypass, recoveryPercent: units.length ? Math.round(active * 100 / units.length) : 100 });
  } catch {
    return send(res, 400, { error: 'Invalid request body.' });
  }
}

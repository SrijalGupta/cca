function json(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function rebuildRelayPath(units) {
  return units.filter((unit) => unit.active).map((unit) => unit.id);
}

export default function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return json(res, 405, { error: 'Method not allowed.' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    if (!body || !Array.isArray(body.units)) {
      return json(res, 400, { error: 'A units array is required.' });
    }

    const action = String(body.action || '');
    const id = Number(body.id) || 0;
    const units = body.units.map((unit) => ({
      id: Number(unit.id),
      active: Boolean(unit.active),
    }));

    if (units.some((unit) => !Number.isInteger(unit.id))) {
      return json(res, 400, { error: 'Every unit must have an integer ID.' });
    }

    let relayCurrent = false;
    let message = 'Network state loaded.';
    const target = units.find((unit) => unit.id === id);

    if (action === 'add') {
      if (id <= 0) message = 'Enter a positive unit ID.';
      else if (target) message = 'Duplicate unit ID. Addition rejected.';
      else {
        units.push({ id, active: true });
        message = `Rescue Unit ${id} added successfully.`;
      }
    } else if (action === 'fail') {
      if (!target) message = 'Rescue unit not found.';
      else if (!target.active) message = 'Unit has already failed.';
      else {
        target.active = false;
        message = `Failure detected at Rescue Unit ${id}.`;
      }
    } else if (action === 'recover') {
      if (!target) message = 'Rescue unit not found.';
      else if (target.active) message = 'Unit is already active.';
      else {
        target.active = true;
        relayCurrent = true;
        message = `Rescue Unit ${id} recovered successfully.`;
      }
    } else if (action === 'restore') {
      relayCurrent = true;
      message = units.some((unit) => unit.active)
        ? 'Communication restored successfully.'
        : 'No active rescue units available.';
    } else if (action === 'init') {
      relayCurrent = true;
    }

    const originalPath = units.map((unit) => unit.id);
    const relayPath = relayCurrent ? rebuildRelayPath(units) : [];
    const active = units.filter((unit) => unit.active).length;
    const failed = units.length - active;
    let broken = 0;
    for (let index = 0; index < units.length - 1; index += 1) {
      if (!units[index].active || !units[index + 1].active) broken += 1;
    }
    let bypass = 0;
    if (relayCurrent) {
      for (let index = 0; index < relayPath.length - 1; index += 1) {
        const currentIndex = units.findIndex((unit) => unit.id === relayPath[index]);
        if (units[currentIndex + 1]?.id !== relayPath[index + 1]) bypass += 1;
      }
    }

    return json(res, 200, {
      message,
      units,
      originalPath,
      relayPath,
      relayCurrent,
      total: units.length,
      active,
      failed,
      broken,
      operationalConnections: relayCurrent && active > 0 ? active - 1 : 0,
      bypass,
    });
  } catch (error) {
    return json(res, 400, { error: 'Invalid request body.' });
  }
}

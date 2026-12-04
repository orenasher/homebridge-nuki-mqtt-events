'use strict';
// Minimal Nuki Web API client (no dependencies) — used for the child lock (Smart Lock button on/off).
const https = require('https');

function request(token, method, path, body) {
  return new Promise((resolve, reject) => {
    const data = body !== undefined ? Buffer.from(JSON.stringify(body)) : null;
    const req = https.request({
      host: 'api.nuki.io', path, method,
      headers: {
        Authorization: `Bearer ${token}`, Accept: 'application/json',
        ...(data ? { 'Content-Type': 'application/json', 'Content-Length': data.length } : {}),
      },
      timeout: 15000,
    }, (res) => {
      let out = '';
      res.on('data', (c) => { out += c; });
      res.on('end', () => {
        if (res.statusCode >= 300) {
          let msg = out;
          try { msg = JSON.parse(out).detailMessage || out; } catch (e) { /* not json */ }
          return reject(new Error(`Nuki Web ${method} ${path} → ${res.statusCode}: ${msg}`));
        }
        try { resolve(out ? JSON.parse(out) : null); } catch (e) { resolve(null); }
      });
    });
    req.on('timeout', () => req.destroy(new Error('Nuki Web request timed out')));
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

class NukiWeb {
  constructor(token, nukiIdHex, smartlockId) {
    this.token = token;
    this.nukiIdHex = nukiIdHex ? String(nukiIdHex).toLowerCase() : null;
    this.id = smartlockId ? Number(smartlockId) : null;
  }

  // smartlockId = device type prefix + Nuki ID (hex), e.g. 0x5_4e2cc127
  async findId() {
    if (this.id) return this.id;
    const locks = await request(this.token, 'GET', '/smartlock');
    if (!Array.isArray(locks) || !locks.length) throw new Error('Nuki Web: no smart locks on this account');
    const match = this.nukiIdHex && locks.find((l) => Number(l.smartlockId).toString(16).toLowerCase().endsWith(this.nukiIdHex));
    const lock = match || (locks.length === 1 ? locks[0] : null);
    if (!lock) throw new Error('Nuki Web: several locks on this account — set the Nuki device ID or the Smart Lock ID in the settings');
    this.id = lock.smartlockId;
    return this.id;
  }

  async get() {
    const id = await this.findId();
    return request(this.token, 'GET', `/smartlock/${id}`);
  }

  // The Web API only accepts the whole config object.
  async setButtonEnabled(enabled) {
    const lock = await this.get();
    const cfg = { ...lock.config, buttonEnabled: enabled };
    await request(this.token, 'POST', `/smartlock/${this.id}/config`, cfg);
  }

  // LED on the Smart Lock (on/off). Same whole-config rule as the button.
  // Off = no "flash when unlocked" AND brightness 0, so the ring stays dark (also on manual turns).
  // On = signal back on and the brightness from before (or 3).
  async setLedEnabled(enabled, onBrightness) {
    const lock = await this.get();
    const cur = lock.config || {};
    if (!enabled && cur.ledBrightness > 0) this.lastBrightness = cur.ledBrightness;
    const bright = enabled ? (onBrightness || this.lastBrightness || (cur.ledBrightness > 0 ? cur.ledBrightness : 3)) : 0;
    const cfg = { ...cur, ledEnabled: enabled, ledBrightness: bright };
    await request(this.token, 'POST', `/smartlock/${this.id}/config`, cfg);
    return cur.ledBrightness;
  }

  // Keypad codes (authorization type 13). Needs the token scope "View and manage authorizations".
  async listAuths() {
    const id = await this.findId();
    const list = await request(this.token, 'GET', `/smartlock/${id}/auth`);
    return Array.isArray(list) ? list : [];
  }

  // Activity log (newest first). Needs the token right "View devices".
  async listLog(limit = 30) {
    const id = await this.findId();
    const list = await request(this.token, 'GET', `/smartlock/${id}/log?limit=${Number(limit) || 30}`);
    return Array.isArray(list) ? list : [];
  }

  async addKeypadCode(name, code, limits = {}) {
    const id = await this.findId();
    await request(this.token, 'PUT', `/smartlock/${id}/auth`, { name: name.slice(0, 20), type: 13, code: Number(code), ...limits });
    // the create call returns no body and the entry shows up a little later: look for it by its code
    for (const wait of [1000, 2000, 4000, 8000]) {
      await new Promise((r) => setTimeout(r, this.lookupScale != null ? wait * this.lookupScale : wait));
      const auth = await this.findKeypadCode(code);
      if (auth) return auth.id;
    }
    return null;
  }

  async findKeypadCode(code, name) {
    const list = (await this.listAuths()).filter((a) => a.type === 13);
    return list.find((a) => a.code != null && String(a.code) === String(code))
      || (name ? list.find((a) => a.name === name.slice(0, 20)) : null) || null;
  }

  async updateKeypadCode(authId, fields) {
    const id = await this.findId();
    const body = { ...fields };
    if (body.name) body.name = body.name.slice(0, 20);
    if (body.code != null) body.code = Number(body.code);
    await request(this.token, 'POST', `/smartlock/${id}/auth/${authId}`, body);
  }

  async removeKeypadCode(authId) {
    const id = await this.findId();
    await request(this.token, 'DELETE', `/smartlock/${id}/auth/${authId}`);
  }
}

module.exports = { NukiWeb };

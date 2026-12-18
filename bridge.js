'use strict';
// Nuki Bridge HTTP API client (no dependencies) — for Nuki locks without MQTT
// (Smart Lock 1.0 / 2.0 / 3.0 and others paired with a Nuki Bridge).
// State comes from the Bridge's callbacks (pushed to a small HTTP server here) and from polling /list.

const http = require('http');
const https = require('https');
const crypto = require('crypto');
const os = require('os');
const { EventEmitter } = require('events');

const CALLBACK_PATH = '/nuki-bridge-callback';

// Hashed token (Bridge firmware 1.13 / 2.2.x and later): the token itself never goes over the network
function authParams(token, plain) {
  if (plain) return { token };
  const ts = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
  const rnr = crypto.randomInt(0, 65535);
  const hash = crypto.createHash('sha256').update(`${ts},${rnr},${token}`).digest('hex');
  return { ts, rnr, hash };
}

function getJson(url, timeoutMs) {
  return new Promise((resolve, reject) => {
    const lib = url.startsWith('https:') ? https : http;
    const req = lib.get(url, { timeout: timeoutMs || 10000 }, (res) => {
      let out = '';
      res.on('data', (c) => { out += c; });
      res.on('end', () => {
        if (res.statusCode >= 300) {
          const err = new Error(`HTTP ${res.statusCode}${out ? `: ${out.slice(0, 200)}` : ''}`);
          err.status = res.statusCode;
          return reject(err);
        }
        try { resolve(out ? JSON.parse(out) : null); } catch (e) { reject(new Error(`Bad answer: ${out.slice(0, 200)}`)); }
      });
    });
    req.on('timeout', () => req.destroy(new Error('timed out')));
    req.on('error', reject);
  });
}

// Bridges that report to Nuki's servers (needs internet on the Bridge)
async function discoverBridges() {
  const r = await getJson('https://api.nuki.io/discover/bridges', 10000);
  return (r && Array.isArray(r.bridges) ? r.bridges : []).map((b) => ({ ip: b.ip, port: b.port || 8080, bridgeId: b.bridgeId }));
}

function localIps() {
  const ips = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) if (a.family === 'IPv4' && !a.internal) ips.push(a.address);
  }
  return ips;
}

// The local IP on the same /24 as the Bridge (good enough for home networks), else the first one
function ipFacing(host) {
  const ips = localIps();
  const net = String(host || '').split('.').slice(0, 3).join('.');
  return ips.find((ip) => ip.startsWith(`${net}.`)) || ips[0] || null;
}

class NukiBridge extends EventEmitter {
  constructor(opts) {
    super();
    this.host = opts.host || null;
    this.port = Number(opts.port) || 8080;
    this.token = opts.token;
    this.plain = !!opts.plainToken;
    this.wantId = opts.nukiId != null && opts.nukiId !== '' ? String(opts.nukiId) : null; // decimal or hex
    this.callbackPort = Number(opts.callbackPort) || 8891;
    this.callbackHost = opts.callbackHost || null;
    this.pollMs = Math.max(10, Number(opts.pollSeconds) || 30) * 1000;
    this.log = opts.log;
    this.queue = Promise.resolve();
    this.device = null; // { nukiId (decimal), deviceType, name }
  }

  // The Bridge handles one request at a time — calls are queued, and retried once when it is busy (503)
  request(path, params) {
    const run = async () => {
      if (!this.host) throw new Error('Bridge IP not known');
      for (let attempt = 0; ; attempt++) {
        const q = new URLSearchParams({ ...(params || {}), ...authParams(this.token, this.plain) });
        try {
          return await getJson(`http://${this.host}:${this.port}${path}?${q}`, 15000);
        } catch (e) {
          if (e.status === 401) throw new Error('Bridge: wrong token (401) — check the token from the Nuki app (Bridge → Manage Bridge → HTTP API)');
          if (e.status === 503 && attempt < 2) { await new Promise((r) => setTimeout(r, 1500)); continue; }
          throw new Error(`Bridge ${path}: ${e.message}`);
        }
      }
    };
    const p = this.queue.then(run, run);
    this.queue = p.catch(() => {});
    return p;
  }

  async list() {
    const r = await this.request('/list');
    return Array.isArray(r) ? r : [];
  }

  pick(devices) {
    const locks = devices.filter((d) => d.deviceType !== 2); // not the Opener
    if (this.wantId) {
      const w = this.wantId.toLowerCase();
      const hit = locks.find((d) => String(d.nukiId) === w || Number(d.nukiId).toString(16).toLowerCase() === w);
      if (hit) return hit;
    }
    return locks[0] || null;
  }

  async lockAction(code) {
    if (!this.device) throw new Error('No lock found on the Bridge yet');
    const r = await this.request('/lockAction', { nukiId: this.device.nukiId, deviceType: this.device.deviceType, action: code, nowait: 1 });
    if (r && r.success === false) throw new Error('Bridge: the lock action was not accepted');
    // No callback on some setups — check the state a few times while the motor runs
    this.burst();
    return r;
  }

  burst() {
    clearTimeout(this.burstTimer);
    let n = 0;
    const tick = () => {
      if (++n > 12) return;
      this.poll().catch(() => {});
      this.burstTimer = setTimeout(tick, 2500);
    };
    this.burstTimer = setTimeout(tick, 2500);
  }

  async poll() {
    const devices = await this.list();
    const d = this.pick(devices);
    if (!d) {
      if (!this.warnedNone) this.log.warn('Bridge: no Nuki lock found on the Bridge');
      this.warnedNone = true;
      return;
    }
    this.warnedNone = false;
    if (!this.device || this.device.nukiId !== d.nukiId) {
      this.device = { nukiId: d.nukiId, deviceType: d.deviceType, name: d.name };
      this.emit('device', this.device);
    }
    if (d.lastKnownState) this.emit('state', { ...d.lastKnownState, nukiId: d.nukiId, deviceType: d.deviceType }, 'poll');
  }

  async startServer() {
    this.server = http.createServer((req, res) => {
      if (req.method !== 'POST' || !req.url.startsWith(CALLBACK_PATH)) { res.writeHead(404); res.end(); return; }
      let body = '';
      req.on('data', (c) => { body += c; if (body.length > 65536) req.destroy(); });
      req.on('end', () => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end('{"success":true}');
        let s;
        try { s = JSON.parse(body); } catch (e) { return; }
        if (!s || typeof s !== 'object') return;
        if (this.device && s.nukiId != null && String(s.nukiId) !== String(this.device.nukiId)) return; // another device on the Bridge
        this.emit('state', s, 'callback');
      });
    });
    await new Promise((resolve, reject) => {
      this.server.once('error', reject);
      this.server.listen(this.callbackPort, '0.0.0.0', () => { this.server.removeListener('error', reject); resolve(); });
    });
  }

  callbackUrl() {
    const ip = this.callbackHost || ipFacing(this.host);
    return ip ? `http://${ip}:${this.callbackPort}${CALLBACK_PATH}` : null;
  }

  // Register our callback on the Bridge; old ones from this plugin (another IP / port) are removed first
  async ensureCallback() {
    const url = this.callbackUrl();
    if (!url) throw new Error('could not find this server\'s IP — set "Callback IP" in the settings');
    const r = await this.request('/callback/list');
    const cbs = (r && r.callbacks) || [];
    if (cbs.some((c) => c.url === url)) return { url, added: false };
    for (const c of cbs.filter((x) => String(x.url).includes(CALLBACK_PATH))) {
      await this.request('/callback/remove', { id: c.id }).catch(() => {});
    }
    const left = cbs.filter((x) => !String(x.url).includes(CALLBACK_PATH)).length;
    if (left >= 3) throw new Error('the Bridge already has 3 callbacks (its limit) — remove one, or the plugin uses polling only');
    const a = await this.request('/callback/add', { url });
    if (a && a.success === false) throw new Error(`the Bridge did not accept the callback (${a.message || 'no reason given'})`);
    return { url, added: true };
  }

  async start() {
    if (!this.host) {
      try {
        const found = await discoverBridges();
        if (found.length) {
          this.host = found[0].ip;
          this.port = found[0].port || this.port;
          this.log.info(`Bridge found at ${this.host}:${this.port} — set it in the settings to skip the search`);
        }
      } catch (e) { /* no internet */ }
      if (!this.host) { this.log.error('Bridge: no IP set and none found on the network — set the Bridge IP in the settings'); return; }
    }
    try {
      await this.startServer();
    } catch (e) {
      this.log.warn(`Bridge: could not open port ${this.callbackPort} for callbacks (${e.message}) — polling only`);
      this.server = null;
    }
    const first = async () => {
      try {
        await this.poll();
        this.log.info(`Bridge ${this.host}:${this.port} connected${this.device ? ` — lock "${this.device.name}" (Nuki ID ${Number(this.device.nukiId).toString(16).toUpperCase()})` : ''}`);
        if (this.server) {
          try {
            const cb = await this.ensureCallback();
            this.log.info(`Bridge: ${cb.added ? 'callback added' : 'callback in place'} → ${cb.url}`);
          } catch (e) {
            this.log.warn(`Bridge: no callback (${e.message}) — the state is polled every ${this.pollMs / 1000} s`);
          }
        }
        return true;
      } catch (e) {
        this.log.warn(`Bridge ${this.host}:${this.port}: ${e.message} — trying again in a minute`);
        return false;
      }
    };
    let ok = await first();
    const next = () => {
      if (this.closed) return;
      this.timer = setTimeout(async () => {
        if (!ok) ok = await first();
        else {
          try { await this.poll(); this.pollWarned = false; } catch (e) {
            if (!this.pollWarned) this.log.warn(`Bridge: ${e.message}`);
            this.pollWarned = true;
          }
        }
        next();
      }, ok ? this.pollMs : 60000);
    };
    next();
  }

  close() {
    this.closed = true;
    clearTimeout(this.timer);
    clearTimeout(this.burstTimer);
    if (this.server) this.server.close();
  }
}

module.exports = { NukiBridge, discoverBridges, CALLBACK_PATH };

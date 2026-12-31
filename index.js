'use strict';
const { MiniBroker, topicMatches, COMMAND } = require('./broker');

const PLUGIN = 'homebridge-nuki-mqtt-events';
const PLATFORM = 'NukiMqttEvents';

// Nuki MQTT API v1.6 – lockActionEvent: LockAction,Trigger,AuthID,CodeID,Extra
// Extra for keypad actions = keypad source (0 back key, 1 code, 2 fingerprint)
const SOURCES = { backkey: 0, code: 1, fingerprint: 2 };
const ACTIONS = { unlock: 1, lock: 2, unlatch: 3, locknGo: 4, locknGoUnlatch: 5 };

// Nuki MQTT "state" → Matter LockState (0 not fully locked, 1 locked, 2 unlocked).
// Transitional states (2 unlocking, 4 locking, 7 unlatching) are ignored.
const NUKI_TO_MATTER = { 1: 1, 3: 2, 5: 2, 6: 2, 254: 0 };
const NUKI_STATE_NAMES = { 0: 'uncalibrated', 1: 'locked', 2: 'unlocking', 3: 'unlocked', 4: 'locking', 5: 'unlatched', 6: "unlocked (lock 'n' go)", 7: 'unlatching', 253: 'boot run', 254: 'motor blocked', 255: 'undefined' };
const UNLOCKED_STATES = [3, 5, 6];

module.exports = (api) => api.registerPlatform(PLUGIN, PLATFORM, NukiMqttEvents);



// Matter schedules → Nuki authorization limits (the keypad holds one day mask, one time window, one date range)
const NUKI_DAY = { sunday: 1, monday: 64, tuesday: 32, wednesday: 16, thursday: 8, friday: 4, saturday: 2 };
const MATTER_DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
// Several Home schedules cannot be joined without opening the door at times nobody allowed. So: windows with the
// same hours are joined into one day mask; otherwise only the first window counts, and only one date range (the
// current one, or else the next one). `notes` says what was left out.
function nukiLimits(sched, notes = []) {
  const out = { allowedWeekDays: 127, allowedFromTime: 0, allowedUntilTime: 0, allowedFromDate: null, allowedUntilDate: null };
  if (!sched) return out;
  const week = sched.week || [];
  if (week.length) {
    const hours = (w) => [w.startHour * 60 + w.startMinute, w.endHour * 60 + w.endMinute];
    const [from, until] = hours(week[0]);
    const same = week.filter((w) => hours(w).join() === `${from},${until}`);
    let mask = 0;
    for (const w of same) {
      const dm = w.daysMask;
      MATTER_DAYS.forEach((d, i) => { if (typeof dm === 'number' ? dm & (1 << i) : dm && dm[d]) mask |= NUKI_DAY[d]; });
    }
    out.allowedWeekDays = mask || 127;
    if (!(from === 0 && until >= 23 * 60 + 59)) { out.allowedFromTime = from; out.allowedUntilTime = until; }
    if (same.length < week.length) notes.push('hours');
  }
  const year = (sched.year || []).slice().sort((x, y) => x.localStartTime - y.localStartTime);
  if (year.length) {
    const local = (t) => { const d = new Date((t + 946684800) * 1000); return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes()).toISOString(); };
    const y = year.find((x) => Date.parse(local(x.localEndTime)) > Date.now()) || year[year.length - 1];
    out.allowedFromDate = local(y.localStartTime);
    out.allowedUntilDate = local(y.localEndTime);
    if (year.length > 1) notes.push('dates');
  }
  return out;
}

// A port number from the settings, or the default (with a message) when it is not a real port
function portOr(value, def, name, log) {
  if (value === undefined || value === null || value === '') return def;
  const n = Number(value);
  if (Number.isInteger(n) && n >= 1 && n <= 65535) return n;
  log.error(`${name} in the settings is not a valid port (1–65535) — using ${def}`);
  return def;
}

// The broker address from the settings. People paste full addresses, also with a login in them:
// it is taken apart here, so the login still works but never reaches the log.
function brokerAddress(value) {
  let s = String(value || '').trim().replace(/^[a-z][a-z0-9+.-]*:\/\//i, '');
  const out = { host: '127.0.0.1', port: null, username: null, password: null };
  const at = s.lastIndexOf('@');
  if (at >= 0) {
    const dec = (x) => { try { return decodeURIComponent(x); } catch (e) { return x; } };
    const login = s.slice(0, at), c = login.indexOf(':');
    out.username = dec(c >= 0 ? login.slice(0, c) : login);
    if (c >= 0) out.password = dec(login.slice(c + 1));
    s = s.slice(at + 1);
  }
  s = s.split(/[/?#]/)[0];
  const m = /^\[([^\]]+)\](?::(\d+))?$/.exec(s) || /^([^:]+):(\d+)$/.exec(s);
  if (m) { s = m[1]; if (m[2]) out.port = Number(m[2]); }
  if (s) out.host = s;
  return out;
}

const instances = new Set(); // every settings block of this plugin in this Homebridge

const FINGERPRINT_SWITCH = { name: 'Nuki Fingerprint', sources: ['fingerprint'], actions: ['unlock', 'unlatch', 'locknGoUnlatch'] };

// Ready-made setups ("Quick setup" in the settings). A config without a preset keeps working as before (custom).
function applyPreset(cfg, log) {
  const preset = cfg.preset || 'custom';
  if (preset === 'custom') return cfg;
  const c = JSON.parse(JSON.stringify(cfg));
  const token = c.childLock && c.childLock.token;
  const lock = preset === 'full' || preset === 'lock';
  c.doorLock = { ...(c.doorLock || {}), enabled: lock };
  if (lock) c.doorLock.accessCodes = !!token && c.doorLock.accessCodes !== false;
  c.keypad = { ...(c.keypad || {}), enabled: preset === 'full' };
  c.childLock = { ...(c.childLock || {}), enabled: lock && !!token, style: 'matter' };
  if (preset === 'lock') c.noSwitches = true; // lock only: no extra switches
  else if (!(Array.isArray(c.switches) && c.switches.length)) c.switches = [{ ...FINGERPRINT_SWITCH }];
  if (log && lock && !token) log.info('Quick setup: add a Nuki Web token in the settings to get the child lock and keypad codes from Home');
  return c;
}

// Nuki activity log actions we know (Nuki Web API); anything else is new — e.g. the Keypad 2 NFC theft detection
const KNOWN_LOG_ACTIONS = new Set([1, 2, 3, 4, 5, 6, 7, 208, 209, 224, 225, 226, 240, 241, 242, 243, 250, 251, 252, 253, 254, 255]);

class NukiMqttEvents {
  constructor(log, config, api) {
    this.log = log;
    this.config = applyPreset(config || {}, log);
    this.startedAt = Date.now();
    this.api = api;
    this.cached = new Map();
    this.switches = [];
    // connection: 'mqtt' (default — Nuki with Wi-Fi / Thread) or 'bridge' (Nuki Bridge HTTP API, e.g. Smart Lock 2.0)
    this.mode = this.config.connection === 'bridge' ? 'bridge' : this.config.brokerMode || (this.config.host ? 'external' : 'embedded');
    this.deviceKey = this.config.deviceId || 'nuki'; // see fixedDeviceKey()
    instances.add(this);
    this.prefix = this.config.topicPrefix || 'nuki';
    this.nukiId = this.config.deviceId || null; // learned from incoming topics when not configured
    this.nukiState = null;
    this.stateWaiters = new Set();
    this.lockCfg = this.config.doorLock && this.config.doorLock.enabled ? this.config.doorLock : null;
    // lock type in Home: 'matter' (default — needs a Matter home hub: HomePod / HomePod mini / Apple TV 4K)
    // or 'homekit' (a classic HomeKit lock on the Homebridge bridge — works with any home hub, no extra pairing)
    this.lockType = this.lockCfg && this.lockCfg.type === 'homekit' ? 'homekit' : 'matter';
    this.keypadCfg = this.config.keypad && this.config.keypad.enabled ? this.config.keypad : null;
    this.keypadLow = false;
    this.childCfg = this.config.childLock && this.config.childLock.enabled && this.config.childLock.token ? this.config.childLock : null;
    this.childOn = false;
    this.doorOpen = null;
    this.relockTimer = null;
    this.matter = null;
    this.battery = { percent: null, charging: null, critical: false };
    api.on('didFinishLaunching', () => {
      this.setup();
      if (this.mode === 'bridge') this.startBridge();
      else if (this.mode === 'embedded') this.startBroker().catch((e) => this.log.error(`Built-in MQTT broker: ${e.message}`));
      else try { this.connect(); } catch (e) { this.log.error(`Could not connect to the MQTT broker: ${e.message}. Check the broker address and port in the settings.`); }
      if (this.lockCfg && this.lockType === 'matter') this.startLock();
      if (this.childCfg) this.startChildLock();
      if (this.lockCfg && this.lockType === 'matter' && this.lockCfg.accessCodes !== false) {
        this.loadCodes();
        // limits an older version sent too wide (or a date range that has passed) are corrected on the keypad
        // and so is everything that did not reach the keypad before the restart: a code removed, added or changed in Home while the internet was down
        const wide = (e) => e.id && JSON.stringify(e.sentLimits || this.limitsFor(null)) !== JSON.stringify(this.limitsFor(e.userIndex));
        if (Object.values(this.codeMap).some((e) => e.removed || !e.synced || wide(e)) && this.web()) this.syncCodesSoon();
      }
      if (this.config.personSensors) {
        setTimeout(() => this.refreshPeople(), 5000); // after every restart
        this.peopleTimer = setInterval(() => this.refreshPeople(), 10 * 60 * 1000);
      }
      // Activity history for the settings page + "keypad moved" from the Nuki activity log
      if (this.config.activityLog !== false && this.web()) {
        setTimeout(() => this.pollActivity(), 8000);
        this.activityTimer = setInterval(() => this.pollActivity(), (Number(this.config.activityPollSeconds) || 60) * 1000);
      }
      this.watchTests();
    });
    api.on('shutdown', () => {
      instances.delete(this);
      clearTimeout(this.relockTimer);
      clearInterval(this.childPoll);
      clearInterval(this.ledPoll);
      clearTimeout(this.codeTimer); clearTimeout(this.codeRetry); clearTimeout(this.leftTimer); clearTimeout(this.leftPulse); clearTimeout(this.statusTimer); clearInterval(this.peopleTimer); clearInterval(this.activityTimer); clearTimeout(this.theftTimer); Object.values(this.repeatTimers || {}).forEach(clearTimeout);
      try { require('fs').unwatchFile(this.testFile()); } catch (e) { /* not watched */ }
      if (this.client) this.client.end(true);
      if (this.broker) this.broker.close();
      if (this.bridge) this.bridge.close();
      if (this.matter) this.matter.close().catch(() => {});
    });
  }

  configureAccessory(acc) { this.cached.set(acc.UUID, acc); }

  // The key inside the identity (UUID) of every accessory: the Nuki ID, or "nuki" when none was set. It stays what it
  // was when the accessories were made: filling in or changing the Nuki ID later must not replace them in Home.
  fixedDeviceKey() {
    const own = String(this.config.deviceId || 'nuki');
    const { Service, Characteristic, uuid } = this.api.hap;
    const found = new Map();
    for (const acc of this.cached.values()) {
      const info = acc.getService(Service.AccessoryInformation);
      const serial = String((info && info.getCharacteristic(Characteristic.SerialNumber).value) || '');
      for (let i = serial.indexOf('-'); i > 0; i = serial.indexOf('-', i + 1)) {
        const key = serial.slice(0, i), rest = serial.slice(i + 1);
        if (![rest, `person-${rest}`, 'door-switch', 'homekit-door-lock', 'hap-lock'].some((x) => uuid.generate(`${PLATFORM}:${key}:${x}`) === acc.UUID)) continue;
        found.set(key, (found.get(key) || 0) + 1);
        break;
      }
    }
    if (found.has(own)) return own;
    // never the accessories of another Nuki that has its own block in the settings
    const others = new Set([...instances].filter((x) => x !== this).map((x) => String(x.config.deviceId || 'nuki')));
    const [best] = [...found].filter(([k]) => !others.has(k)).sort((x, y) => y[1] - x[1]);
    return best ? best[0] : own;
  }

  // The accessory of every switch in the settings. A switch keeps its accessory (room, automations) when it is renamed:
  // the settings page saves a fixed "id" with it, and the accessory remembers which switch it belongs to.
  switchAccessories(defs) {
    const { Service, Characteristic, uuid } = this.api.hap;
    const uuidOf = (base) => uuid.generate(`${PLATFORM}:${this.deviceKey}:${base}`);
    const idOf = (def) => String(def.id || def.name);
    const sigOf = (def) => JSON.stringify([(def.sources || ['fingerprint']).slice().sort(), (def.actions || []).slice().sort(), (def.codeIds || []).map(Number).sort()]);
    const found = new Map(); // switch id -> accessory
    const taken = new Set();
    const take = (id, acc) => { if (acc && !found.has(id) && !taken.has(acc)) { found.set(id, acc); taken.add(acc); } };
    const cached = [...this.cached.values()];
    for (const def of defs) take(idOf(def), cached.find((a) => a.context.switchId === idOf(def)));
    for (const def of defs) { // made by an older version: the identity came from the name
      const acc = this.cached.get(uuidOf(idOf(def)));
      if (acc && acc.context.switchId === undefined) take(idOf(def), acc);
    }
    // Renamed without the settings page (JSON editor): the one switch that is gone and does exactly the same
    const left = defs.filter((d) => !found.has(idOf(d)) && (!d.id || d.id === d.name));
    const free = cached.filter((a) => a.context.switchId !== undefined && !taken.has(a));
    for (const def of left) {
      const same = free.filter((a) => a.context.switchSig === sigOf(def));
      if (same.length === 1 && left.filter((d) => sigOf(d) === sigOf(def)).length === 1) take(idOf(def), same[0]);
    }
    return defs.map((def) => {
      const id = idOf(def);
      let acc = found.get(id);
      const isNew = !acc;
      if (isNew) {
        let base = id;
        for (let n = 2; this.cached.has(uuidOf(base)); n++) base = `${id}#${n}`; // that identity belongs to a renamed switch
        acc = new this.api.platformAccessory(def.name, uuidOf(base));
        acc.context.switchBase = base;
        found.set(id, acc);
        this.cached.set(acc.UUID, acc);
      }
      const c = acc.context;
      const before = JSON.stringify(c);
      const oldName = c.switchName || acc.displayName;
      if (c.switchBase === undefined) c.switchBase = id;
      const shared = defs.find((d) => idOf(d) === id); // two entries with one name share one accessory, as before
      c.switchId = id;
      if (def === shared) {
        c.switchName = def.name;
        c.switchSig = sigOf(def);
        if (!isNew && oldName !== def.name) {
          acc.displayName = def.name;
          c.renameTo = def.name;
          this.log.info(`Switch renamed: "${oldName}" → "${def.name}" (same accessory in Home)`);
        }
      }
      acc.getService(Service.AccessoryInformation)
        .setCharacteristic(Characteristic.Manufacturer, 'Oren Asher')
        .setCharacteristic(Characteristic.Model, 'Nuki MQTT Event Switch')
        .setCharacteristic(Characteristic.SerialNumber, `${this.deviceKey}-${c.switchBase}`);
      if (isNew) this.api.registerPlatformAccessories(PLUGIN, PLATFORM, [acc]);
      else if (JSON.stringify(c) !== before) this.api.updatePlatformAccessories([acc]);
      return { def, acc };
    });
  }

  setup() {
    const { Service, Characteristic, uuid } = this.api.hap;
    this.deviceKey = this.fixedDeviceKey();
    const defs = this.config.noSwitches ? [] : this.config.switches && this.config.switches.length
      ? this.config.switches
      : [{ name: 'Nuki Fingerprint', sources: ['fingerprint'] }];
    const keep = new Set();

    for (const { def, acc } of this.switchAccessories(defs)) {
      keep.add(acc.UUID);
      const svc = acc.getService(Service.Switch) || acc.addService(Service.Switch, def.name);
      const sw = {
        def,
        svc,
        on: false,
        timer: null,
        sources: (def.sources || ['fingerprint']).map((s) => SOURCES[s]).filter((s) => s !== undefined),
        actions: (def.actions || ['unlock', 'unlatch', 'locknGoUnlatch']).map((a) => ACTIONS[a]).filter(Boolean),
        codeIds: (def.codeIds || []).filter((x) => x !== null && x !== '' && Number(x) > 0).map(Number),
      };
      svc.getCharacteristic(Characteristic.On)
        .onGet(() => sw.on)
        .onSet((v) => { if (v) this.pulse(sw, 'manual'); else this.set(sw, false); });
      if (acc.context.renameTo) {
        svc.setCharacteristic(Characteristic.Name, def.name);
        if (Characteristic.ConfiguredName) {
          if (!svc.testCharacteristic(Characteristic.ConfiguredName)) svc.addOptionalCharacteristic(Characteristic.ConfiguredName);
          svc.setCharacteristic(Characteristic.ConfiguredName, def.name);
        }
        delete acc.context.renameTo;
      }
      this.switches.push(sw);
    }

    if (this.lockCfg) keep.add(this.setupDoorSwitch());
    if (this.lockCfg && this.lockType === 'homekit') {
      try { keep.add(this.setupHomeKitLock()); } catch (e) { this.log.error(`HomeKit lock setup failed: ${e.stack || e.message}`); }
    }
    if (this.keypadCfg) keep.add(this.setupKeypad());
    if (this.lockCfg) for (const id of this.setupAlerts()) keep.add(id);
    if (this.config.personSensors) {
      if (!this.peopleFileOk()) this.rebuildPeople();
      for (const id of this.setupPersonSensors(this.loadPeople())) keep.add(id);
    }
    if (this.childCfg && this.childCfg.style !== 'matter' && !(this.lockCfg && this.lockType === 'homekit')) {
      try { keep.add(this.setupChildLock()); } catch (e) { this.log.error(`Child lock setup failed: ${e.stack || e.message}`); }
    }

    if (this.config.ledSwitch && this.config.ledSwitch.enabled) {
      try { keep.add(this.setupLedSwitch()); } catch (e) { this.log.error(`LED switch setup failed: ${e.stack || e.message}`); }
    }

    const stale = [...this.cached.values()].filter((a) => !keep.has(a.UUID));
    if (stale.length) this.api.unregisterPlatformAccessories(PLUGIN, PLATFORM, stale);
    for (const a of stale) this.cached.delete(a.UUID);
    this.didSetup = true;
  }

  // ---------- Keypad accessory: a button (fingerprint = single press, code = double press) + battery ----------
  // The Nuki only reports keypadBatteryCritical (true/false) — no percentage — so the level shows 100% or 10%.

  setupKeypad() {
    const { Service, Characteristic, uuid } = this.api.hap;
    const name = this.keypadCfg.name || 'Nuki Keypad';
    const id = uuid.generate(`${PLATFORM}:${this.deviceKey}:keypad`);
    let acc = this.cached.get(id);
    if (!acc) {
      acc = new this.api.platformAccessory(name, id);
      this.api.registerPlatformAccessories(PLUGIN, PLATFORM, [acc]);
    }
    acc.getService(Service.AccessoryInformation)
      .setCharacteristic(Characteristic.Manufacturer, 'Nuki')
      .setCharacteristic(Characteristic.Model, 'Keypad')
      .setCharacteristic(Characteristic.SerialNumber, `${this.deviceKey}-keypad`);
    const btn = acc.getService(Service.StatelessProgrammableSwitch) || acc.addService(Service.StatelessProgrammableSwitch, name);
    btn.getCharacteristic(Characteristic.ProgrammableSwitchEvent).setProps({ validValues: [0, 1] });
    const bat = acc.getService(Service.Battery) || acc.addService(Service.Battery, `${name} Battery`);
    this.keypadLow = acc.context.low === true;
    bat.getCharacteristic(Characteristic.BatteryLevel).onGet(() => (this.keypadLow ? 10 : 100));
    bat.getCharacteristic(Characteristic.StatusLowBattery).onGet(() => (this.keypadLow ? 1 : 0));
    bat.getCharacteristic(Characteristic.ChargingState).onGet(() => 2); // not chargeable
    this.keypadAcc = acc;
    this.keypadBtn = btn;
    this.keypadBat = bat;
    return id;
  }

  // ---------- A sensor per person: opens for a moment when that person unlocks (Home notifies with the name) ----------

  // Not in the pairing folder (nuki-matter-lock): resetting the pairing deletes that folder
  peopleFile() { return require('path').join(this.api.user.storagePath(), 'nuki-mqtt-events-people.json'); }

  readPeople(file) {
    try { const v = JSON.parse(require('fs').readFileSync(file, 'utf8')); return Array.isArray(v) ? v.filter((x) => x && x.authId != null) : null; } catch (e) { return null; }
  }

  peopleFileOk() { return this.readPeople(this.peopleFile()) !== null; }

  loadPeople() { return this.readPeople(this.peopleFile()) || []; }

  savePeople(list) {
    const fs = require('fs');
    const tmp = `${this.peopleFile()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(list, null, 2));
    fs.renameSync(tmp, this.peopleFile()); // never a half-written file
  }

  // No list (first start of this version, deleted or damaged): take it from the old place, and add the sensors that
  // are already in Home, so a missing file never removes a sensor with its room, name and automations.
  rebuildPeople() {
    const old = this.readPeople(require('path').join(this.api.user.storagePath(), 'nuki-matter-lock', 'people.json'));
    const list = old || [];
    if (!old) {
      const { Service, Characteristic, uuid } = this.api.hap;
      for (const acc of this.cached.values()) {
        const info = acc.getService(Service.AccessoryInformation);
        const serial = String((info && info.getCharacteristic(Characteristic.SerialNumber).value) || '');
        const authId = acc.context.authId ?? (serial.startsWith(`${this.deviceKey}-`) ? serial.slice(this.deviceKey.length + 1) : null);
        if (authId == null || acc.UUID !== uuid.generate(`${PLATFORM}:${this.deviceKey}:person-${authId}`)) continue;
        list.push({ authId: Number(authId), name: acc.context.personName || acc.displayName, learned: true });
      }
      if (list.length) this.log.info(`The list of people was missing — kept the ${list.length} person sensor(s) already in Home`);
    }
    try { if (old || list.length) this.savePeople(list); } catch (e) { this.log.warn(`Person sensors: could not save the list: ${e.message}`); }
  }

  personOff() { return new Set((this.config.peopleOff || []).map(String)); }

  setupPersonSensors(all) {
    const { Service, Characteristic, uuid } = this.api.hap;
    this.personSvc = this.personSvc || {};
    this.personState = this.personState || {};
    // Only the people ticked in the settings get a sensor; unticked ones are removed from Home
    const off = this.personOff();
    const list = all.filter((x) => !off.has(String(x.authId)));
    for (const x of all) {
      if (!off.has(String(x.authId))) continue;
      const id = uuid.generate(`${PLATFORM}:${this.deviceKey}:person-${x.authId}`);
      const acc = this.cached.get(id);
      if (acc && this.didSetup) { this.api.unregisterPlatformAccessories(PLUGIN, PLATFORM, [acc]); this.cached.delete(id); this.log.info(`Person sensor removed: "${x.name}" (unticked)`); }
      delete this.personSvc[x.authId];
    }
    const ids = [];
    const names = this.config.peopleNames || {};
    for (const person of list) {
      const key = `person-${person.authId}`;
      const id = uuid.generate(`${PLATFORM}:${this.deviceKey}:${key}`);
      // The name chosen in the settings page wins over the name from Nuki
      const name = String(names[person.authId] || person.name).trim() || person.name;
      let acc = this.cached.get(id);
      if (!acc) {
        acc = new this.api.platformAccessory(name, id);
        this.api.registerPlatformAccessories(PLUGIN, PLATFORM, [acc]);
        this.cached.set(id, acc);
        this.log.info(`Person sensor added: "${name}"`);
      }
      acc.getService(Service.AccessoryInformation)
        .setCharacteristic(Characteristic.Manufacturer, 'Nuki')
        .setCharacteristic(Characteristic.Model, 'Person')
        .setCharacteristic(Characteristic.SerialNumber, `${this.deviceKey}-${person.authId}`);
      const svc = acc.getService(Service.ContactSensor) || acc.addService(Service.ContactSensor, name);
      if (acc.context.personName && acc.context.personName !== name) {
        svc.setCharacteristic(Characteristic.Name, name);
        if (Characteristic.ConfiguredName) svc.setCharacteristic(Characteristic.ConfiguredName, name);
        acc.displayName = name;
        this.api.updatePlatformAccessories([acc]);
        this.log.info(`Person sensor renamed: "${acc.context.personName}" → "${name}"`);
      }
      acc.context.personName = name;
      acc.context.authId = person.authId;
      svc.getCharacteristic(Characteristic.ContactSensorState).onGet(() => (this.personState[person.authId] ? 1 : 0));
      this.personSvc[person.authId] = { svc, person: { ...person, name } };
      ids.push(id);
    }
    return ids;
  }

  // People on the Nuki Keypad (Nuki Web), without the codes this plugin made from Home
  async refreshPeople() {
    const web = this.web();
    if (!web) { this.log.warn('Person sensors need the Nuki Web token'); return; }
    try {
      const ours = /^(Apple Home|Home)( \d+)?$/;
      const auths = await web.listAuths();
      if (!auths.length) { this.log.debug('Person sensors: Nuki Web gave an empty list — nothing changed'); return; }
      // Keypad people (code / fingerprint) and Nuki-app users (phones) — not Nuki Web itself or the codes this plugin made
      const list = auths
        .filter((a) => a.type === 13 && a.name && !ours.test(String(a.name).trim()))
        .map((a) => ({ authId: a.authId, name: String(a.name).trim() }));
      for (const a of auths) {
        if (a.type !== 0 || !a.name || /^Nuki Web$/i.test(String(a.name).trim())) continue;
        if (list.some((x) => String(x.authId) === String(a.authId))) continue;
        list.push({ authId: a.authId, name: `${String(a.name).trim()} (app)`, app: true });
      }
      const old = this.loadPeople();
      this.peopleAt = Date.now();
      // People the plugin learned from who actually opened stay, unless Nuki Web now knows them (then its name is used)
      const known = new Set(list.map((x) => String(x.authId)));
      for (const x of old) if (x.learned && !known.has(String(x.authId))) list.push(x);
      if (JSON.stringify(old) === JSON.stringify(list)) return;
      this.log.info(`People on the keypad: ${list.map((x) => x.name).join(', ') || '(none)'}`);
      this.writeStatus();
      this.savePeople(list);
      this.setupPersonSensors(list);
      const keepIds = new Set(list.map((x) => String(x.authId)));
      const { uuid } = this.api.hap;
      const gone = old.filter((x) => !keepIds.has(String(x.authId)));
      for (const x of gone) {
        const id = uuid.generate(`${PLATFORM}:${this.deviceKey}:person-${x.authId}`);
        const acc = this.cached.get(id);
        if (acc) { this.api.unregisterPlatformAccessories(PLUGIN, PLATFORM, [acc]); this.cached.delete(id); }
        delete this.personSvc[x.authId];
        this.log.info(`Person sensor removed: "${x.name}"`);
      }
    } catch (e) {
      this.log.warn(`Person sensors: ${e.message}`);
    }
  }

  personOpened(ev) {
    if (!this.personSvc) return;
    // Keypad openings carry the person's keypad ID as codeId (Nuki Web lists it as authId); the authId is the keypad's own
    const key = ev.codeId > 0 ? ev.codeId : ev.authId;
    const hit = Object.values(this.personSvc).find(({ person }) => Number(person.authId) === key);
    if (!hit) {
      if (!ev.retried && Date.now() - (this.peopleAt || 0) > 15000) {
        this.log.info(`Opened by a keypad person not on the list yet (codeId ${ev.codeId}) — refreshing the list`);
        this.refreshPeople().then(() => this.personOpened({ ...ev, retried: true }));
        return;
      }
      // Nuki Web does not know this person (yet): make a sensor from who actually opened; rename it in the Home app
      const id = ev.codeId || ev.authId;
      if (!id) return;
      const list = this.loadPeople();
      if (!list.some((x) => String(x.authId) === String(id))) {
        list.push({ authId: id, name: ev.codeId > 0 ? `Keypad ${id}` : `Nuki app ${id}`, learned: true });
        try {
          this.savePeople(list);
        } catch (e) { /* ignore */ }
        this.log.info(`New person ${id} (not on Nuki Web) — added a sensor; rename it in the settings page`);
        this.setupPersonSensors(list);
        this.writeStatus();
      }
      if (!ev.created && !this.personOff().has(String(id))) this.personOpened({ ...ev, retried: true, created: true });
      return;
    }
    const { svc, person } = hit;
    this.log.info(`Opened by ${person.name}`);
    const C = this.api.hap.Characteristic;
    this.personState[person.authId] = true;
    svc.updateCharacteristic(C.ContactSensorState, 1);
    clearTimeout(this.personTimers && this.personTimers[person.authId]);
    this.personTimers = this.personTimers || {};
    this.personTimers[person.authId] = setTimeout(() => {
      this.personState[person.authId] = false;
      svc.updateCharacteristic(C.ContactSensorState, 0);
    }, this.personPulseMs ?? 5000);
  }

  // ---------- Door alerts: forced open, left open (repeats while open) ----------

  alertCfg() {
    const a = (this.lockCfg && this.lockCfg.alerts) || {};
    return {
      forced: a.forcedOpen !== false,
      forcedName: a.forcedName || 'Door Forced Open',
      leftMin: a.leftOpenMinutes === undefined || a.leftOpenMinutes === null || a.leftOpenMinutes === '' ? 5 : Number(a.leftOpenMinutes) || 0,
      repeatMin: a.repeat === false ? 0 : Number(a.repeatMinutes) || Number(a.leftOpenMinutes) || 5,
      leftName: a.leftOpenName || 'Door Left Open',
      theft: a.keypadMoved === true, // only with Nuki's theft-detection battery cover — off until turned on
      theftName: a.keypadMovedName || 'Keypad Moved',
      theftMin: Number(a.keypadMovedMinutes) || 5,
      jam: a.jammed !== false,
      kbat: a.keypadBattery !== false,
      kbatName: a.keypadBatteryName || 'Keypad Battery Low',
      kbatRepeat: a.keypadBatteryRepeatMinutes === 0 ? 0 : Number(a.keypadBatteryRepeatMinutes) || 120,
      kbatQuiet: a.keypadBatteryQuietNight !== false,
      lbat: a.lockBattery !== false,
      lbatName: a.lockBatteryName || 'Lock Battery Low',
      lbatPercent: Number(a.lockBatteryPercent) || 20,
      lbatRepeat: a.lockBatteryRepeatMinutes === 0 ? 0 : Number(a.lockBatteryRepeatMinutes) || 120,
      lbatQuiet: a.lockBatteryQuietNight !== false,
      jamName: a.jammedName || 'Lock Jammed',
    };
  }

  sensorAcc(key, name, model) {
    const { Service, Characteristic, uuid } = this.api.hap;
    const id = uuid.generate(`${PLATFORM}:${this.deviceKey}:${key}`);
    let acc = this.cached.get(id);
    if (!acc) {
      acc = new this.api.platformAccessory(name, id);
      this.api.registerPlatformAccessories(PLUGIN, PLATFORM, [acc]);
      this.cached.set(id, acc);
    }
    acc.getService(Service.AccessoryInformation)
      .setCharacteristic(Characteristic.Manufacturer, 'Nuki')
      .setCharacteristic(Characteristic.Model, model)
      .setCharacteristic(Characteristic.SerialNumber, `${this.deviceKey}-${key}`);
    const svc = acc.getService(Service.ContactSensor) || acc.addService(Service.ContactSensor, name);
    if (acc.context.sensorName !== name && (acc.context.sensorName || acc.displayName !== name)) {
      // the name was changed in the settings: rename the sensor in Home
      svc.setCharacteristic(Characteristic.Name, name);
      if (Characteristic.ConfiguredName) svc.setCharacteristic(Characteristic.ConfiguredName, name);
      acc.displayName = name;
      this.api.updatePlatformAccessories([acc]);
      this.log.info(`Sensor renamed: "${acc.context.sensorName || model}" → "${name}"`);
    }
    acc.context.sensorName = name;
    svc.getCharacteristic(Characteristic.ContactSensorState).onGet(() => (this.alertState[key] ? 1 : 0));
    this.alertSvc[key] = svc;
    return id;
  }

  setupAlerts() {
    const c = this.alertCfg(), ids = [];
    this.alertState = this.alertState || {};
    this.alertSvc = {};
    if (c.forced) ids.push(this.sensorAcc('forced-open', c.forcedName, 'Door Forced Open'));
    if (c.leftMin > 0) ids.push(this.sensorAcc('left-open', c.leftName, 'Door Left Open'));
    if (c.theft) ids.push(this.sensorAcc('keypad-moved', c.theftName, 'Keypad Moved'));
    if (c.jam) ids.push(this.sensorAcc('jammed', c.jamName, 'Lock Jammed'));
    if (c.kbat) ids.push(this.sensorAcc('keypad-battery', c.kbatName, 'Keypad Battery Low'));
    if (c.lbat) ids.push(this.sensorAcc('lock-battery', c.lbatName, 'Lock Battery Low'));
    return ids;
  }

  setAlert(key, on) {
    this.alertState[key] = on;
    const svc = this.alertSvc && this.alertSvc[key];
    if (svc) svc.updateCharacteristic(this.api.hap.Characteristic.ContactSensorState, on ? 1 : 0);
  }

  // Remember when someone used the lock, so a door opened right after an unlock is not "forced"
  touchLock() {
    this.lockActivityAt = Date.now();
    // An unlock reported late (the Nuki's message can lag behind the door sensor): it was not a forced entry
    if (this.alertState && this.alertState['forced-open'] && Date.now() - (this.forcedAt || 0) < 60000) {
      this.log.info('Lock activity right after the forced-open alert — it was a normal opening, alert cleared');
      this.setAlert('forced-open', false);
    }
  }

  doorAlerts(open) {
    if (!this.alertState) return;
    const c = this.alertCfg();
    clearTimeout(this.leftTimer); clearTimeout(this.leftPulse);
    if (!open) {
      if (this.alertState['forced-open']) this.log.info('Door closed — forced-open alert cleared');
      this.setAlert('forced-open', false);
      this.setAlert('left-open', false);
      return;
    }
    // Checked a few seconds later, so a lock state that arrives just after the door sensor is taken into account
    const openedAt = Date.now();
    if (c.forced) {
      setTimeout(() => {
        if (this.doorOpen !== true || this.doorOpenedAt !== openedAt) return;
        const recent = openedAt - (this.lockActivityAt || 0) < (this.forcedGraceMs ?? 15000);
        if (this.nukiState !== 1 || recent) return;
        // Only trust "locked" when the Nuki is connected and its state is current (not right after a restart)
        const settle = this.forcedSettleMs ?? 30000;
        const embedded = this.mode === 'embedded' || this.mode === 'bridge';
        const fresh = embedded
          ? this.nukiOnline === true && openedAt - (this.nukiOnlineAt || 0) > settle
          : openedAt - (this.startedAt || 0) > settle * 4;
        if (!fresh) { this.log.info('Door opened while the lock state is not current (Nuki not connected yet) — no forced-open alert'); return; }
        this.log.warn('ALERT: the door was opened while the lock is locked (forced open)');
        this.forcedAt = Date.now();
        this.setAlert('forced-open', true);
        if (this.matter && this.matter.reportAlarm) this.matter.reportAlarm(6).catch(() => {});
      }, this.forcedCheckMs ?? 10000);
    }
    this.doorOpenedAt = openedAt;
    if (c.leftMin > 0) {
      const unit = this.alertMinuteMs ?? 60000;
      const fire = () => {
        this.log.warn(`ALERT: the door has been open for ${Math.round((Date.now() - this.doorOpenedAt) / unit)} min`);
        if (this.alertState['left-open']) { // already on: closed → open again = a new notification
          this.setAlert('left-open', false);
          this.leftPulse = setTimeout(() => this.setAlert('left-open', true), this.alertPulseMs ?? 2000);
        } else this.setAlert('left-open', true);
        if (this.matter && this.matter.reportAlarm) this.matter.reportAlarm(7).catch(() => {});
        if (c.repeatMin > 0) this.leftTimer = setTimeout(fire, c.repeatMin * unit);
      };
      this.leftTimer = setTimeout(fire, c.leftMin * unit);
    }
  }

  // ---------- Keypad moved (Keypad 2 NFC theft detection) ----------

  // Strong alert: the "Keypad Moved" sensor opens and the lock in Home reports a tamper alarm
  keypadMoved(why, test) {
    if (!this.alertSvc || !this.alertSvc['keypad-moved']) { this.log.warn(`Keypad moved (${why}) — turn on the "Keypad moved" alert in the settings to get it in Home`); return; }
    const c = this.alertCfg();
    this.log.warn(`ALERT${test ? ' (TEST)' : ''}: the keypad was moved or removed (${why})`);
    clearTimeout(this.theftTimer);
    const fire = () => {
      this.setAlert('keypad-moved', true);
      // DoorLockAlarm 5 = front escutcheon removed (tamper)
      if (this.matter && this.matter.reportAlarm) this.matter.reportAlarm(5).catch(() => {});
      this.theftTimer = setTimeout(() => this.setAlert('keypad-moved', false), test ? 15000 : c.theftMin * 60000);
    };
    if (this.alertState['keypad-moved']) { this.setAlert('keypad-moved', false); this.theftTimer = setTimeout(fire, 2000); } else fire();
  }

  // ---------- Activity log (Nuki Web): history for the settings page, and events MQTT does not send ----------

  async pollActivity() {
    const web = this.web();
    if (!web || this.activityBusy) return;
    this.activityBusy = true;
    try {
      const list = await web.listLog(30);
      const ids = new Set(list.map((e) => e.id));
      const first = !this.activitySeen;
      const fresh = first ? [] : list.filter((e) => !this.activitySeen.has(e.id));
      this.activitySeen = ids;
      for (const e of fresh.reverse()) {
        const text = JSON.stringify(e);
        if (/theft|tamper|moved|removed/i.test(text) || !KNOWN_LOG_ACTIONS.has(Number(e.action))) {
          if (!KNOWN_LOG_ACTIONS.has(Number(e.action))) this.log.warn(`Nuki activity log: new kind of entry (action ${e.action}, trigger ${e.trigger}, "${e.name || ''}") — treated as "keypad moved"`);
          this.keypadMoved(`Nuki activity log, action ${e.action}`);
        }
      }
      const history = list.slice(0, 20).map((e) => ({ date: e.date, action: e.action, trigger: e.trigger, source: e.source, name: e.name || '', state: e.state }));
      if (JSON.stringify(history) !== JSON.stringify(this.history)) { this.history = history; this.writeStatus(); }
    } catch (e) {
      if (!this.activityWarned) this.log.warn(`Activity log: ${e.message}`);
      this.activityWarned = true;
    } finally {
      this.activityBusy = false;
    }
  }

  // ---------- Test buttons on the settings page (the page writes a small file, the plugin picks it up) ----------

  testFile() { return require('path').join(this.api.user.storagePath(), 'nuki-matter-lock', 'test-alert.json'); }

  watchTests() {
    const fs = require('fs');
    let last = null;
    try { last = fs.readFileSync(this.testFile(), 'utf8'); } catch (e) { /* none */ }
    fs.watchFile(this.testFile(), { interval: 2000 }, () => {
      let raw;
      try { raw = fs.readFileSync(this.testFile(), 'utf8'); } catch (e) { return; }
      if (raw === last) return;
      last = raw;
      let req;
      try { req = JSON.parse(raw); } catch (e) { return; }
      if (!req || Date.now() - Date.parse(req.at) > 60000) return;
      this.testAlert(req.alert);
    });
  }

  testAlert(key) {
    if (key === 'keypad-moved') return this.keypadMoved('test from the settings page', true);
    if (!this.alertSvc || !this.alertSvc[key]) { this.log.warn(`Test: the "${key}" alert is off`); return; }
    this.log.warn(`ALERT (TEST): ${key}`);
    this.setAlert(key, true);
    if (key === 'forced-open' && this.matter && this.matter.reportAlarm) this.matter.reportAlarm(6).catch(() => {});
    if (key === 'jammed' && this.matter && this.matter.reportAlarm) this.matter.reportAlarm(0).catch(() => {});
    setTimeout(() => this.setAlert(key, false), 15000);
  }

  // Repeating alert sensor: opens, then closes and opens again every N minutes (a new notification each time)
  // while the condition lasts. No repeats at night (23:00–07:00) when quiet is on.
  repeatAlert(key, on, minutes, quiet, message) {
    if (!this.alertSvc || !this.alertSvc[key]) return;
    this.repeatOn = this.repeatOn || {};
    this.repeatTimers = this.repeatTimers || {};
    if (!on) {
      if (this.repeatOn[key]) this.log.info(`${key}: OK again — alert cleared`);
      this.repeatOn[key] = false;
      clearTimeout(this.repeatTimers[key]);
      if (this.alertState[key]) this.setAlert(key, false);
      return;
    }
    if (this.repeatOn[key]) return;
    this.repeatOn[key] = true;
    const unit = this.alertMinuteMs ?? 60000;
    const quietNow = () => { const h = new Date().getHours(); return quiet && (h >= 23 || h < 7); };
    const fire = (first) => {
      if (!this.repeatOn[key]) return;
      if (first || !quietNow()) {
        this.log.warn(`ALERT: ${message}`);
        if (this.alertState[key]) {
          this.setAlert(key, false);
          setTimeout(() => { if (this.repeatOn[key]) this.setAlert(key, true); }, this.alertPulseMs ?? 2000);
        } else this.setAlert(key, true);
      }
      if (minutes > 0) this.repeatTimers[key] = setTimeout(() => fire(false), minutes * unit);
    };
    fire(true);
  }

  keypadBatteryAlert(low) {
    const c = this.alertCfg();
    this.repeatAlert('keypad-battery', low, c.kbatRepeat, c.kbatQuiet, 'keypad battery low — replace the keypad batteries');
  }

  // Lock battery at or below the set percent (or critical) and not charging
  lockBatteryAlert() {
    const c = this.alertCfg(), b = this.battery || {};
    if (b.percent == null && !b.critical) return;
    const wasOn = this.repeatOn && this.repeatOn['lock-battery'];
    const limit = wasOn ? c.lbatPercent + 5 : c.lbatPercent; // a little hysteresis
    const low = !b.charging && (b.critical || (b.percent != null && b.percent <= limit));
    this.repeatAlert('lock-battery', low, c.lbatRepeat, c.lbatQuiet, `lock battery ${b.percent ?? '?'}% — charge the lock`);
  }

  onKeypadBattery(raw) {
    const low = ['true', '1'].includes(String(raw).trim().toLowerCase());
    this.keypadBatteryAlert(low);
    if (low === this.keypadLow && this.keypadAcc && this.keypadAcc.context.low !== undefined) return;
    this.keypadLow = low;
    if (!this.keypadAcc) return;
    this.keypadAcc.context.low = low;
    const C = this.api.hap.Characteristic;
    this.keypadBat.updateCharacteristic(C.StatusLowBattery, low ? 1 : 0);
    this.keypadBat.updateCharacteristic(C.BatteryLevel, low ? 10 : 100);
    this.log.info(`Keypad battery: ${low ? 'LOW — replace the batteries' : 'OK'}`);
  }

  keypadPress(source) {
    if (!this.keypadBtn) return;
    const ev = source === SOURCES.fingerprint ? 0 : source === SOURCES.code ? 1 : null;
    if (ev === null) return;
    this.keypadBtn.updateCharacteristic(this.api.hap.Characteristic.ProgrammableSwitchEvent, ev);
  }

  // ---------- LED switch: the light ring on the Smart Lock on/off (Nuki Web API, cloud) ----------

  setupLedSwitch() {
    const { Service, Characteristic, uuid } = this.api.hap;
    const name = this.config.ledSwitch.name || 'Lock LED';
    const id = uuid.generate(`${PLATFORM}:${this.deviceKey}:led`);
    let acc = this.cached.get(id);
    if (!acc) {
      acc = new this.api.platformAccessory(name, id);
      this.api.registerPlatformAccessories(PLUGIN, PLATFORM, [acc]);
    }
    acc.getService(Service.AccessoryInformation)
      .setCharacteristic(Characteristic.Manufacturer, 'Nuki')
      .setCharacteristic(Characteristic.Model, 'Smart Lock LED')
      .setCharacteristic(Characteristic.SerialNumber, `${this.deviceKey}-led`);
    this.ledOn = acc.context.ledOn !== false;
    const svc = acc.getService(Service.Switch) || acc.addService(Service.Switch, name);
    svc.getCharacteristic(Characteristic.On)
      .onGet(() => this.ledOn)
      .onSet((v) => this.applyLed(!!v));
    this.ledAcc = acc;
    this.ledSvc = svc;
    if (!this.web()) {
      this.log.warn('LED switch: needs the Nuki Web token (the same one as the child lock) — add it in the settings');
    } else if (!this.ledPoll) {
      const poll = async () => {
        if (this.ledWorker || Date.now() < (this.ledPendingUntil || 0)) return;
        try {
          const lock = await this.nukiWeb.get();
          const c = (lock && lock.config) || {};
          const on = !(c.ledEnabled === false || c.ledBrightness === 0);
          if (c.ledBrightness > 0) { this.ledBrightness = c.ledBrightness; if (this.ledAcc) this.ledAcc.context.ledBrightness = c.ledBrightness; }
          this.ledSent = on;
          this.setLed(on);
        } catch (e) { this.log.debug(`LED switch: ${e.message}`); }
      };
      setTimeout(poll, 15000);
      this.ledPoll = setInterval(poll, 30 * 60000);
    }
    return id;
  }

  setLed(on) {
    this.ledOn = on;
    if (this.ledAcc) this.ledAcc.context.ledOn = on;
    if (this.ledSvc) this.ledSvc.updateCharacteristic(this.api.hap.Characteristic.On, on);
  }

  applyLed(on) {
    this.log.info(`Lock LED ${on ? 'ON' : 'OFF'} — sending to Nuki Web`);
    this.ledWant = on;
    this.ledPendingUntil = Date.now() + 10 * 60000;
    this.setLed(on);
    if (!this.web()) { this.log.warn('LED switch: no Nuki Web token in the settings'); return Promise.resolve(); }
    if (!this.ledWorker) this.ledWorker = this.ledSync().finally(() => { this.ledWorker = null; });
    return Promise.resolve();
  }

  async ledSync() {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    await sleep(1500); // merge quick on/off taps
    let attempt = 0, delay = 3000;
    for (;;) {
      const want = this.ledWant;
      if (want === this.ledSent) return;
      try {
        const before = await this.nukiWeb.setLedEnabled(want, this.ledBrightness || (this.ledAcc && this.ledAcc.context.ledBrightness));
        if (!want && before > 0) { this.ledBrightness = before; if (this.ledAcc) this.ledAcc.context.ledBrightness = before; }
        this.ledSent = want;
        this.log.info(`Lock LED ${want ? 'ON' : 'OFF'} saved in Nuki Web`);
        attempt = 0; delay = 3000;
      } catch (e) {
        const busy = / 423:/.test(e.message);
        if (++attempt > (busy ? 8 : 3)) {
          this.log.error(`LED switch: gave up — ${e.message}`);
          this.ledPendingUntil = 0;
          if (this.ledSent !== undefined) this.setLed(this.ledSent);
          return;
        }
        this.log.warn(`LED switch: ${busy ? 'the Smart Lock is still applying the previous change' : e.message} — retrying in ${Math.round(delay / 1000)} s`);
        await sleep(delay);
        delay = Math.min(delay * 2, 60000);
      }
    }
  }

  // ---------- Child lock: disables the button on the Smart Lock (Nuki Web API, cloud) ----------

  setupChildLock() {
    const { Service, Characteristic, uuid } = this.api.hap;
    const name = this.childCfg.name || 'Child Lock';
    const id = uuid.generate(`${PLATFORM}:${this.deviceKey}:${this.childCfg.style === 'lock' ? 'hap-lock' : 'child-lock'}`);
    let acc = this.cached.get(id);
    if (!acc) {
      acc = new this.api.platformAccessory(name, id);
      this.api.registerPlatformAccessories(PLUGIN, PLATFORM, [acc]);
    }
    acc.getService(Service.AccessoryInformation)
      .setCharacteristic(Characteristic.Manufacturer, 'Nuki')
      .setCharacteristic(Characteristic.Model, 'Child Lock (button disabled)')
      .setCharacteristic(Characteristic.SerialNumber, `${this.deviceKey}-child-lock`);
    this.childOn = acc.context.childOn === true;
    if (this.childCfg.style === 'lock') return this.setupHapLock(acc, id, { name: this.childCfg.lockName || 'Nuki', model: 'Smart Lock (MQTT)' });
    const svc = acc.getService(Service.Switch) || acc.addService(Service.Switch, name);
    svc.getCharacteristic(Characteristic.On)
      .onGet(() => this.childOn)
      .onSet((v) => this.applyChild(!!v));
    this.childAcc = acc;
    this.childSvc = svc;
    return id;
  }

  // Home's switch is answered right away; one background worker sends only the latest wanted value to
  // Nuki Web. Quick toggles are merged, and "423 Locked" (the lock is still applying the previous change)
  // is retried with a growing delay instead of failing.
  applyChild(on) {
    this.log.info(`Child lock ${on ? 'ON — disabling' : 'OFF — enabling'} the button on the Smart Lock`);
    this.childWant = on;
    this.childPendingUntil = Date.now() + 20 * 60000; // the lock reports the new value only after it syncs
    this.setChild(on);
    if (!this.childWorker) this.childWorker = this.childSync().finally(() => { this.childWorker = null; });
    return Promise.resolve();
  }

  async childSync() {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    await sleep(this.childDebounceMs ?? 1500); // merge quick on/off taps
    let attempt = 0, delay = this.childRetryMs ?? 3000;
    for (;;) {
      const want = this.childWant;
      if (want === this.childSent) return; // Nuki already has this value
      try {
        await this.nukiWeb.setButtonEnabled(!want);
        this.childSent = want;
        if (attempt) this.log.info(`Child lock ${want ? 'ON' : 'OFF'} sent to Nuki Web`);
        attempt = 0; delay = this.childRetryMs ?? 3000;
      } catch (e) {
        const busy = / 423:/.test(e.message);
        if (++attempt > (busy ? 8 : 3)) {
          this.log.error(`Child lock: gave up — ${e.message}`);
          this.childPendingUntil = 0;
          if (this.childSent !== undefined) this.setChild(this.childSent);
          return;
        }
        this.log.warn(`Child lock: ${busy ? 'the Smart Lock is still applying the previous change' : e.message} — retrying in ${Math.round(delay / 1000)} s`);
        await sleep(delay);
        delay = Math.min(delay * 2, 60000);
      }
    }
  }

  // Lock type "HomeKit": the door lock as a classic HomeKit lock on the Homebridge bridge (no Matter hub needed)
  setupHomeKitLock() {
    const { Service, Characteristic, uuid } = this.api.hap;
    const name = this.lockCfg.name || 'Front Door';
    const id = uuid.generate(`${PLATFORM}:${this.deviceKey}:homekit-door-lock`);
    let acc = this.cached.get(id);
    if (!acc) {
      acc = new this.api.platformAccessory(name, id, this.api.hap.Categories.DOOR_LOCK);
      this.api.registerPlatformAccessories(PLUGIN, PLATFORM, [acc]);
    }
    acc.getService(Service.AccessoryInformation)
      .setCharacteristic(Characteristic.Manufacturer, 'Nuki')
      .setCharacteristic(Characteristic.SerialNumber, `${this.deviceKey}-homekit-lock`);
    this.childOn = acc.context.childOn === true;
    this.setupHapLock(acc, id, { name, model: `Smart Lock (${this.mode === 'bridge' ? 'Nuki Bridge' : 'MQTT'})` });
    // "Unlatch" (open the door) as a button next to the lock — HomeKit locks have no unlatch of their own
    const unlatch = acc.getServiceById(Service.Switch, 'unlatch');
    if (this.lockCfg.unlatch !== false) {
      const sw = unlatch || acc.addService(Service.Switch, `${name} Open`, 'unlatch');
      let on = false;
      sw.getCharacteristic(Characteristic.On)
        .onGet(() => on)
        .onSet((v) => {
          if (!v) { on = false; return; }
          on = true;
          this.actuate('unlatch', 'Home (Open button)').catch((e) => this.log.warn(`Open door: ${e.message}`));
          setTimeout(() => { on = false; sw.updateCharacteristic(Characteristic.On, false); }, 1500);
        });
    } else if (unlatch) acc.removeService(unlatch);
    return id;
  }

  // HomeKit lock with the child lock inside it (LockPhysicalControls), plus battery and jammed state.
  setupHapLock(acc, id, o = {}) {
    const { Service, Characteristic } = this.api.hap;
    const name = o.name || 'Nuki';
    acc.getService(Service.AccessoryInformation).setCharacteristic(Characteristic.Model, o.model || 'Smart Lock (MQTT)');
    const lock = acc.getService(Service.LockMechanism) || acc.addService(Service.LockMechanism, name);
    lock.getCharacteristic(Characteristic.LockCurrentState).onGet(() => this.hapCurrent());
    lock.getCharacteristic(Characteristic.LockTargetState)
      .onGet(() => (this.nukiState === 1 ? 1 : UNLOCKED_STATES.includes(this.nukiState) ? 0 : this.hapTarget ?? 1))
      .onSet(async (v) => {
        const action = Number(v) === 1 ? 'lock' : 'unlock';
        if (action === 'lock' && this.doorOpen === true) {
          this.log.warn('HomeKit lock: refused to lock while the door is open');
          throw new this.api.hap.HapStatusError(-70402);
        }
        this.hapTarget = Number(v);
        this.actuate(action, 'Home (HomeKit lock)').catch((e) => {
          this.log.warn(`HomeKit lock: ${e.message}`);
          // not done: Home goes back to the real state instead of staying on "Unlocking…"
          this.hapTarget = undefined;
          setTimeout(() => lock.updateCharacteristic(Characteristic.LockTargetState, UNLOCKED_STATES.includes(this.nukiState) ? 0 : 1), 500);
        });
      });
    // the child lock lives on the Lock Management service below (Home ignored it here)
    if (lock.testCharacteristic(Characteristic.LockPhysicalControls)) lock.removeCharacteristic(lock.getCharacteristic(Characteristic.LockPhysicalControls));
    // Lock Management service (part of Apple's HomeKit lock profile): auto-lock timeout + child lock
    const mgmt = acc.getService(Service.LockManagement) || acc.addService(Service.LockManagement, `${name} Settings`);
    mgmt.getCharacteristic(Characteristic.Version).onGet(() => '1.0');
    mgmt.getCharacteristic(Characteristic.LockControlPoint).onSet(() => {});
    const addChar = (svc, C) => (svc.testCharacteristic(C) ? svc.getCharacteristic(C) : svc.addCharacteristic(C));
    // HAP-NodeJS names it LockManagementAutoSecurityTimeout
    const AutoTimeout = Characteristic.LockManagementAutoSecurityTimeout || Characteristic.AutoSecurityTimeout;
    this.hapAutoLock = Number(acc.context.autoLock ?? (this.lockCfg && this.lockCfg.lockAfterCloseSeconds) ?? 0) || 0;
    this.hapAutoLockSet = acc.context.autoLock !== undefined; // Home has set it at least once
    addChar(mgmt, AutoTimeout)
      .onGet(() => this.hapAutoLock)
      .onSet((v) => {
        this.hapAutoLock = Number(v) || 0;
        acc.context.autoLock = this.hapAutoLock;
        this.log.info(`HomeKit lock: Home set auto-lock to ${this.hapAutoLock ? `${this.hapAutoLock} s` : 'off'}`);
        this.setHomeAutoLock(this.hapAutoLock, 'Home (HomeKit)');
      });
    this.hapMgmt = mgmt;
    const oldChild = acc.getServiceById(Service.LockMechanism, 'child');
    if (this.childCfg) {
      addChar(mgmt, Characteristic.LockPhysicalControls)
        .onGet(() => (this.childOn ? 1 : 0))
        .onSet((v) => this.applyChild(Number(v) === 1));
      // Child lock as a secondary lock service ("Child Lock" section with Locked / Unlocked in the accessory)
      const childName = this.childCfg.name || 'Child Lock';
      const child = oldChild || acc.addService(Service.LockMechanism, childName, 'child');
      child.getCharacteristic(Characteristic.LockCurrentState).onGet(() => (this.childOn ? 1 : 0));
      child.getCharacteristic(Characteristic.LockTargetState)
        .onGet(() => (this.childOn ? 1 : 0))
        .onSet((v) => this.applyChild(Number(v) === 1));
      this.hapChild = child;
    } else {
      // no Nuki Web token: no child lock (it is done through Nuki Web)
      if (oldChild) acc.removeService(oldChild);
      if (mgmt.testCharacteristic(Characteristic.LockPhysicalControls)) mgmt.removeCharacteristic(mgmt.getCharacteristic(Characteristic.LockPhysicalControls));
    }
    lock.setPrimaryService(true);
    const bat = acc.getService(Service.Battery) || acc.addService(Service.Battery, `${name} Battery`);
    bat.getCharacteristic(Characteristic.BatteryLevel).onGet(() => this.battery.percent ?? 100);
    bat.getCharacteristic(Characteristic.StatusLowBattery).onGet(() => (this.battery.critical || (this.battery.percent ?? 100) <= 20 ? 1 : 0));
    bat.getCharacteristic(Characteristic.ChargingState).onGet(() => (this.battery.charging ? 1 : 0));
    this.childAcc = acc;
    this.hapLock = lock;
    this.hapBat = bat;
    return id;
  }

  hapCurrent() {
    const s = this.nukiState;
    if (s === 1) return 1; // secured
    if (UNLOCKED_STATES.includes(s)) return 0; // unsecured
    if (s === 254) return 2; // jammed
    return 3; // unknown
  }

  updateHapLock() {
    if (!this.hapLock) return;
    const C = this.api.hap.Characteristic;
    const cur = this.hapCurrent();
    this.hapLock.updateCharacteristic(C.LockCurrentState, cur);
    if (cur === 0 || cur === 1) { this.hapTarget = cur; this.hapLock.updateCharacteristic(C.LockTargetState, cur); }
  }

  updateHapBattery() {
    if (!this.hapBat) return;
    const C = this.api.hap.Characteristic, b = this.battery;
    if (b.percent != null) this.hapBat.updateCharacteristic(C.BatteryLevel, b.percent);
    this.hapBat.updateCharacteristic(C.StatusLowBattery, b.critical || (b.percent ?? 100) <= 20 ? 1 : 0);
    this.hapBat.updateCharacteristic(C.ChargingState, b.charging ? 1 : 0);
  }

  setChild(on) {
    this.childOn = on;
    if (this.childAcc) this.childAcc.context.childOn = on;
    if (this.childSvc) this.childSvc.updateCharacteristic(this.api.hap.Characteristic.On, on);
    if (this.hapMgmt) this.hapMgmt.updateCharacteristic(this.api.hap.Characteristic.LockPhysicalControls, on ? 1 : 0);
    if (this.hapChild) {
      const C = this.api.hap.Characteristic;
      this.hapChild.updateCharacteristic(C.LockCurrentState, on ? 1 : 0);
      this.hapChild.updateCharacteristic(C.LockTargetState, on ? 1 : 0);
    }
    if (this.matter && this.matter.setChildLock) this.matter.setChildLock(on).catch(() => {});
  }

  web() {
    if (this.nukiWeb) return this.nukiWeb;
    const token = this.childCfg ? this.childCfg.token : this.config.childLock && this.config.childLock.token;
    if (!token) return null;
    const { NukiWeb } = require('./nukiWeb');
    const smartlockId = this.config.childLock && this.config.childLock.smartlockId;
    this.nukiWeb = new NukiWeb(token, this.config.deviceId || this.nukiId, smartlockId);
    return this.nukiWeb;
  }

  // ---------- Access codes (Home "Manage Access" → Nuki Keypad) ----------

  codesFile() { return require('path').join(this.api.user.storagePath(), 'nuki-matter-lock', 'keypad-codes.json'); }

  loadCodes() {
    try { this.codeMap = JSON.parse(require('fs').readFileSync(this.codesFile(), 'utf8')); } catch (e) { this.codeMap = {}; }
  }

  saveCodes() {
    this.writeStatus();
    const fs = require('fs');
    try {
      fs.mkdirSync(require('path').dirname(this.codesFile()), { recursive: true });
      fs.writeFileSync(this.codesFile(), JSON.stringify(this.codeMap, null, 2), { mode: 0o600 });
    } catch (e) { this.log.warn(`Access codes: could not save: ${e.message}`); }
  }

  // Nuki Keypad codes: 6 digits 1-9 (the keypad has no 0) and not starting with 12
  checkCode(code) {
    if (!/^[1-9]{6}$/.test(code)) return 'the Nuki Keypad needs exactly 6 digits from 1 to 9 (no 0)';
    if (code.startsWith('12')) return 'Nuki Keypad codes cannot start with 12';
    return null;
  }

  // Called by the Matter lock after Home changed users/codes: list = current PIN codes, fresh = {index: code}
  onCodes(list, fresh, userIndex) {
    if (!this.codeMap) this.loadCodes();
    for (const [i, code] of Object.entries(fresh)) {
      const cur = this.codeMap[i] || {};
      this.codeMap[i] = { ...cur, code, removed: false, synced: cur.code === code && !cur.removed ? cur.synced : false };
      if (userIndex != null) this.codeMap[i].userIndex = userIndex;
    }
    // names (and owners) of the codes; removals are reported by onCodesRemoved
    for (const c of list) {
      const e = this.codeMap[c.index];
      if (!e) continue;
      if (c.userIndex != null) e.userIndex = c.userIndex;
      if (c.name && e.homeName !== c.name) e.homeName = c.name; // a name Home gave the person
    }
    this.saveCodes();
    this.syncCodesSoon();
  }

  // A small status file for the settings page (pairing code, codes on the keypad, last message from the lock)
  writeStatus() {
    clearTimeout(this.statusTimer);
    this.statusTimer = setTimeout(() => {
      try {
        const fs = require('fs'), path = require('path');
        const dir = path.join(this.api.user.storagePath(), 'nuki-matter-lock');
        fs.mkdirSync(dir, { recursive: true });
        const pairing = this.matter && this.matter.pairing ? this.matter.pairing() : null;
        const codes = Object.entries(this.codeMap || {}).filter(([, e]) => !e.removed)
          .map(([i, e]) => ({ index: Number(i), name: e.name || null, onKeypad: !!e.id || (e.synced && e.skipped !== e.code), keypadOk: !this.checkCode(String(e.code || '')), limited: JSON.stringify(this.limitsFor(e.userIndex)) !== JSON.stringify(this.limitsFor(null)) }));
        const status = {
          at: new Date().toISOString(), version: require('./package.json').version,
          nukiId: this.nukiId || null, lastSeen: this.lastSeen || null, nukiState: this.nukiState,
          battery: this.battery, doorOpen: this.doorOpen, matter: pairing, codes, childOn: this.childOn,
          lockType: this.lockCfg ? this.lockType : null,
          people: this.config.personSensors ? this.loadPeople() : [],
          history: this.history || null,
        };
        fs.writeFileSync(path.join(dir, 'ui-status.json'), JSON.stringify(status, null, 2));
      } catch (e) { /* the status file is only for the settings page */ }
    }, 1000);
  }

  limitsFile() { return require('path').join(this.api.user.storagePath(), 'nuki-matter-lock', 'keypad-limits.json'); }

  // Home set or cleared a guest schedule: the user's keypad codes get the same days / hours / dates
  onSchedule(userIndex, sched) {
    if (!this.userLimits) { try { this.userLimits = JSON.parse(require('fs').readFileSync(this.limitsFile(), 'utf8')); } catch (e) { this.userLimits = {}; } }
    const empty = !(sched.week && sched.week.length) && !(sched.year && sched.year.length);
    if (empty) delete this.userLimits[userIndex]; else this.userLimits[userIndex] = sched;
    try { require('fs').writeFileSync(this.limitsFile(), JSON.stringify(this.userLimits), { mode: 0o600 }); } catch (e) { /* folder not there yet */ }
    this.log.info(`Access codes: ${empty ? 'no time limits' : 'time limits'} for Home user ${userIndex}`);
    const notes = [];
    if (!empty) nukiLimits(sched, notes);
    if (notes.includes('hours')) this.log.warn(`Access codes: Home user ${userIndex} has different hours on different days. The Nuki Keypad holds only one time window per code, so the code works only in the first one`);
    if (notes.includes('dates')) this.log.warn(`Access codes: Home user ${userIndex} has several date ranges. The Nuki Keypad holds only one per code, so the code works only in the current (or next) one`);
    if (!this.codeMap) this.loadCodes();
    this.syncCodesSoon();
  }

  limitsFor(userIndex) {
    if (!this.userLimits) { try { this.userLimits = JSON.parse(require('fs').readFileSync(this.limitsFile(), 'utf8')); } catch (e) { this.userLimits = {}; } }
    return nukiLimits(userIndex != null ? this.userLimits[userIndex] : null);
  }

  // Home removed a code (by its index), every code of a user, or all codes
  onCodesRemoved(what) {
    if (!this.codeMap) this.loadCodes();
    let n = 0;
    for (const [i, e] of Object.entries(this.codeMap)) {
      if (what.all || String(what.index) === i || (what.userIndex != null && e.userIndex === what.userIndex)) { e.removed = true; n++; }
    }
    this.log.info(`Access codes: Home removed ${what.all ? 'all codes' : what.index != null ? `code ${what.index}` : `the codes of user ${what.userIndex}`}${n ? '' : ' (not on the keypad)'}`);
    if (!n) return;
    this.saveCodes();
    this.syncCodesSoon();
  }

  syncCodesSoon() {
    clearTimeout(this.codeTimer);
    this.codeTimer = setTimeout(() => {
      if (this.codeSyncing) return this.syncCodesSoon();
      this.codeSyncing = true;
      this.syncCodes().catch((e) => this.log.warn(`Access codes: ${e.message}`)).finally(() => { this.codeSyncing = false; });
    }, this.codeDelayMs ?? 3000); // Home sends the code and then the name — wait for both
  }

  // Keypad names: "Apple Home" for a single code, "Apple Home 1", "Apple Home 2"... when there are more
  // (codes that cannot go on the keypad are not counted). A name Home gives the person wins.
  nameCodes() {
    const base = (this.lockCfg && this.lockCfg.codeName) || 'Apple Home';
    const active = Object.keys(this.codeMap)
      .filter((i) => !this.codeMap[i].removed && !this.checkCode(String(this.codeMap[i].code || '')))
      .sort((a, b) => Number(a) - Number(b));
    active.forEach((i, n) => {
      const e = this.codeMap[i];
      const name = e.homeName || (active.length === 1 ? base : `${base} ${n + 1}`);
      if (e.name !== name) { if (e.name) e.oldName = e.name; e.name = name; e.synced = false; }
      const lim = JSON.stringify(this.limitsFor(e.userIndex));
      if (e.id && JSON.stringify(e.sentLimits || this.limitsFor(null)) !== lim) e.synced = false;
    });
  }

  async syncCodes() {
    const web = this.web();
    this.nameCodes();
    if (!web) { this.log.warn('Access codes: add the Nuki Web token (Child lock section) to send the codes to the Nuki Keypad'); return; }
    let retry = false;
    for (const [i, e] of Object.entries(this.codeMap)) {
      try {
        if (e.removed) {
          if (!e.id && e.code && e.skipped !== e.code) {
            const found = await web.findKeypadCode(e.code, e.name);
            if (found) e.id = found.id;
          }
          if (e.id) {
            try { await web.removeKeypadCode(e.id); } catch (err) { if (!/ 404:/.test(err.message)) throw err; } // already gone in the Nuki app
            this.log.info(`Access codes: removed "${e.name}" from the Nuki Keypad`);
          } else if (e.code && e.skipped !== e.code && e.synced) {
            this.log.warn(`Access codes: "${e.name}" was not found on Nuki Web — remove it in the Nuki app if it is still there`);
          }
          delete this.codeMap[i];
        } else if (!e.synced) {
          const name = e.name || 'Apple Home';
          const why = this.checkCode(String(e.code || ''));
          if (why) {
            // Home keeps the code (it works for Home itself); it just cannot go on the Nuki Keypad
            if (e.id) { await web.removeKeypadCode(e.id); e.id = null; e.authId = null; }
            if (e.skipped !== e.code) this.log.warn(`Access codes: "${name}" stays in Home only — ${why}`);
            e.skipped = e.code; e.synced = true; this.saveCodes();
            continue;
          }
          if (!e.id) { const f = await web.findKeypadCode(e.code); if (f) e.id = f.id; } // already there (id not known yet)
          if (e.id && !(await web.listAuths()).some((a) => a.id === e.id)) { e.id = null; e.authId = null; } // deleted in the Nuki app: create it again
          if (e.id) {
            const limits = this.limitsFor(e.userIndex);
            await web.updateKeypadCode(e.id, { name, code: e.code, ...limits });
            e.sentLimits = limits;
            this.log.info(`Access codes: updated ${e.oldName && e.oldName !== name ? `"${e.oldName}" → ` : ''}"${name}" on the Nuki Keypad`);
            delete e.oldName;
          } else {
            const limits = this.limitsFor(e.userIndex);
            e.id = await web.addKeypadCode(name, e.code, limits);
            e.sentLimits = limits;
            const auth = e.id && (await web.listAuths()).find((a) => a.id === e.id);
            if (auth) e.authId = auth.authId;
            this.log.info(`Access codes: added "${name}" to the Nuki Keypad${e.id ? '' : ' (its Nuki Web entry will be looked up when needed)'}`);
          }
          e.synced = true;
        }
      } catch (err) {
        retry = true;
        this.log.warn(`Access codes: "${e.name || i}": ${err.message}${/ 401| 403/.test(err.message) ? ' — the Nuki Web token needs the scope "View and manage authorizations"' : ''}`);
      }
      this.saveCodes();
    }
    if (retry) { clearTimeout(this.codeRetry); this.codeRetry = setTimeout(() => this.syncCodesSoon(), this.codeRetryMs ?? 120000); }
  }

  // Home user (and code) behind a keypad unlock, for "unlocked by <name>" in Home
  codeUser(ev) {
    if (!ev) return null;
    // Fingerprint (or Nuki-app code) of a person linked in the settings to their Apple Home code
    const people = (this.lockCfg && this.lockCfg.people) || [];
    // Nuki Web lists the person's auth ID; the MQTT event carries it as authId (and the keypad's own ID as codeId)
    const person = people.find((x) => x && x.authId != null && (Number(x.authId) === ev.authId || Number(x.authId) === ev.codeId));
    if (!person && people.length && (ev.authId || ev.codeId)) this.log.info(`Keypad person authId=${ev.authId} codeId=${ev.codeId} is not linked under "Who opened"`);
    if (person && person.homeCode != null) {
      if (!this.codeMap) this.loadCodes();
      const e = this.codeMap[person.homeCode];
      const userIndex = (e && e.userIndex) || Number(person.homeUser) || null;
      if (userIndex) {
        this.log.info(`Opened by ${person.name || `Nuki person ${ev.authId}`} (Apple Home user ${userIndex})`);
        return { userIndex, credIndex: Number(person.homeCode) };
      }
    }
    if (!this.codeMap) return null;
    for (const [i, e] of Object.entries(this.codeMap)) {
      if (e.authId != null && e.userIndex && (e.authId === ev.authId || e.authId === ev.codeId)) return { userIndex: e.userIndex, credIndex: Number(i) };
    }
    return null;
  }

  startChildLock() {
    this.web();
    // Nuki Web keeps the setting it was given; read it back so changes made in the Nuki app show up too.
    const poll = async () => {
      try {
        if (!this.nukiWeb.nukiIdHex && this.nukiId) this.nukiWeb.nukiIdHex = this.nukiId.toLowerCase();
        const lock = await this.nukiWeb.get();
        const on = lock.config && lock.config.buttonEnabled === false;
        if (this.childWorker) return; // a change is being sent right now
        if (on === this.childOn) { this.childPendingUntil = 0; this.childSent = on; return; }
        if (Date.now() < (this.childPendingUntil || 0)) return; // our change is still on its way to the lock
        { this.log.info(`Child lock is ${on ? 'ON' : 'OFF'} (from Nuki Web)`); this.childSent = on; this.setChild(on); }
      } catch (e) {
        this.log.warn(`Child lock: ${e.message}`);
      }
    };
    setTimeout(poll, 5000);
    this.childPoll = setInterval(poll, (Number(this.childCfg.pollMinutes) || 10) * 60000);
  }

  // ---------- Door state input (fed by a Home automation from any door sensor, e.g. Aqara) ----------

  setupDoorSwitch() {
    const { Service, Characteristic, uuid } = this.api.hap;
    const name = this.lockCfg.doorSwitchName || 'Door Open';
    const id = uuid.generate(`${PLATFORM}:${this.deviceKey}:door-switch`);
    let acc = this.cached.get(id);
    if (!acc) {
      acc = new this.api.platformAccessory(name, id);
      this.api.registerPlatformAccessories(PLUGIN, PLATFORM, [acc]);
    }
    acc.getService(Service.AccessoryInformation)
      .setCharacteristic(Characteristic.Manufacturer, 'Oren Asher')
      .setCharacteristic(Characteristic.Model, 'Door State Input')
      .setCharacteristic(Characteristic.SerialNumber, `${this.deviceKey}-door`);
    const svc = acc.getService(Service.Switch) || acc.addService(Service.Switch, name);
    this.doorAcc = acc;
    this.doorSvc = svc;
    this.doorOpen = typeof acc.context.doorOpen === 'boolean' ? acc.context.doorOpen : null; // null = not known yet
    svc.getCharacteristic(Characteristic.On)
      .onGet(() => this.doorOpen === true)
      .onSet((v) => this.setDoor(!!v, 'Home automation'));
    return id;
  }

  setDoor(open, why) {
    const changed = open !== this.doorOpen;
    this.doorOpen = open;
    if (this.doorAcc) this.doorAcc.context.doorOpen = open;
    if (!changed) return;
    this.log.info(`Door ${open ? 'opened' : 'closed'} (${why})`);
    this.doorAlerts(open);
    if (this.matter && this.lockCfg.showDoorState !== false) this.matter.setDoorOpen(open).catch((e) => this.log.warn(`Matter lock: could not update door state: ${e.message}`));
    if (open) {
      if (this.relockTimer) this.log.info('Door opened — auto-lock paused until it closes');
      clearTimeout(this.relockTimer);
      this.relockTimer = null;
    } else {
      this.armRelock('door closed');
    }
  }

  // Auto-lock: the timer starts when the lock is unlocked (by any means — app, keypad, fingerprint, Home)
  // and restarts whenever the door closes. It never locks while the door is open.
  // Delay = the auto-lock time set in the Home app (Matter autoRelockTime), otherwise the plugin setting.
  relockDelay() {
    // What the user last chose in the Home app always wins — "off" there means off,
    // even when the plugin settings still hold an older fallback time.
    const chosen = this.homeAutoLock();
    if (chosen !== null) return chosen > 0 ? chosen : null;
    // The Matter lock keeps Home's auto-lock time itself; 0 there is Home's "off".
    if (this.matter) { const t = this.matter.autoRelockTime(); return t > 0 ? t : null; }
    if (this.hapAutoLockSet) return this.hapAutoLock > 0 ? this.hapAutoLock : null;
    if (this.hapAutoLock > 0) return this.hapAutoLock; // set in Home on the HomeKit lock
    const own = this.lockCfg && this.lockCfg.lockAfterCloseSeconds;
    if (own !== undefined && own !== null && own !== '' && Number(own) >= 0) return Number(own);
    return null;
  }

  homeAutoLockFile() { return require('path').join(this.api.user.storagePath(), 'nuki-matter-lock', 'home-auto-lock.json'); }

  // null = never set in Home (then the older fallbacks apply); a number = seconds, 0 = off.
  homeAutoLock() {
    if (this.homeAutoLockSec === undefined) {
      this.homeAutoLockSec = null;
      try {
        const v = JSON.parse(require('fs').readFileSync(this.homeAutoLockFile(), 'utf8')).seconds;
        if (Number.isFinite(Number(v))) this.homeAutoLockSec = Number(v);
      } catch (e) { /* not set yet */ }
    }
    return this.homeAutoLockSec;
  }

  setHomeAutoLock(sec, from) {
    this.homeAutoLockSec = Math.max(0, Number(sec) || 0);
    try {
      const fs = require('fs');
      fs.mkdirSync(require('path').dirname(this.homeAutoLockFile()), { recursive: true });
      fs.writeFileSync(this.homeAutoLockFile(), JSON.stringify({ seconds: this.homeAutoLockSec, from, at: new Date().toISOString() }));
    } catch (e) { this.log.warn(`Could not save the auto-lock setting: ${e.message}`); }
    if (!this.homeAutoLockSec) {
      if (this.relockTimer) this.log.info('Auto-lock turned off in Home — pending auto-lock cancelled');
      clearTimeout(this.relockTimer);
      this.relockTimer = null;
    }
    this.log.info(`Auto-lock is now ${this.homeAutoLockSec ? `${this.homeAutoLockSec} s` : 'OFF'} (set in ${from})`);
  }

  armRelock(why) {
    clearTimeout(this.relockTimer);
    this.relockTimer = null;
    if (!(this.lockCfg || this.hapLock) || !UNLOCKED_STATES.includes(this.nukiState)) return;
    if (this.doorOpen === true) { this.log.info(`Unlocked (${why}) — will auto-lock after the door closes`); return; }
    const delay = this.relockDelay();
    if (delay === null) return;
    this.log.info(`Auto-lock in ${delay} s (${why}) — ${this.homeAutoLock() !== null ? 'time set in the Home app' : 'time from the plugin settings'}`);
    this.relockTimer = setTimeout(() => {
      this.relockTimer = null;
      if (this.doorOpen === true || !UNLOCKED_STATES.includes(this.nukiState)) return;
      this.actuate('lock', 'auto-lock').catch((e) => {
        this.log.warn(`Auto-lock failed: ${e.message}`);
        if (this.mode === 'external' && !(this.client && this.client.connected)) this.relockOnConnect = true;
      });
    }, delay * 1000);
  }

  // ---------- Matter lock ----------

  async startLock() {
    const opts = { childLock: !!(this.childCfg && this.childCfg.style === 'matter') };
    try {
      this.matter = await this.openMatterLock(opts);
      if (this.nukiState !== null) this.pushLockState();
      this.writeStatus();
    } catch (e) {
      this.log.error(`Matter lock could not start: ${e.stack || e.message}`);
      if (opts.childLock || this.lockCfg.accessCodes !== false) {
        this.log.warn('Matter lock: starting again without the child-lock and access-code profile');
        try { this.matter = await this.openMatterLock({ childLock: false, accessCodes: false, unlatch: false }); if (this.nukiState !== null) this.pushLockState(); } catch (e2) { this.log.error(`Matter lock could not start: ${e2.message}`); }
      }
    }
  }

  async openMatterLock(opts) {
    const c = this.lockCfg;
    const path = require('path');
    {
      const { startMatterLock } = require('./matterLock');
      return startMatterLock({
        log: this.log,
        actuate: (a, why) => this.actuate(a, why),
        isDoorOpen: () => this.doorOpen,
        onChildLock: (on) => this.applyChild(on),
        onAutoRelock: (sec) => this.setHomeAutoLock(sec, 'Home (Matter)'),
        onCodes: (list, fresh, userIndex) => this.onCodes(list, fresh, userIndex),
        onCodesRemoved: (what) => this.onCodesRemoved(what),
        onSchedule: (userIndex, sched) => this.onSchedule(userIndex, sched),
      }, {
        storagePath: path.join(this.api.user.storagePath(), 'nuki-matter-lock'),
        port: portOr(c.matterPort, 5560, 'The Matter port', this.log),
        passcode: Number(c.passcode) || 20262027,
        discriminator: Number(c.discriminator) || 3127,
        name: c.name || 'Front Door',
        serial: this.deviceKey === 'nuki' ? 'nuki-lock' : String(this.deviceKey), // fixed, like the accessories
        lockState: this.nukiState !== null ? NUKI_TO_MATTER[this.nukiState] : undefined,
        doorOpen: c.showDoorState === false ? null : this.doorOpen,
        battery: this.battery,
        childLock: opts.childLock,
        accessCodes: opts.accessCodes !== false && c.accessCodes !== false,
        unlatch: opts.unlatch !== false && c.unlatch !== false,
        childLockName: this.childCfg && this.childCfg.name,
        childOn: this.childOn,
        matterLogLevel: c.matterLogLevel,
      });
    }
  }

  pushLockState() {
    this.updateHapLock();
    const s = NUKI_TO_MATTER[this.nukiState];
    if (s === undefined || !this.matter) return;
    if (this.nukiState === 254) {
      this.matter.reportJam().catch((e) => this.log.warn(`Matter lock: could not report jam: ${e.message}`));
      return;
    }
    this.matter.setLockState(s).catch((e) => this.log.warn(`Matter lock: could not update lock state: ${e.message}`));
  }

  // Send a lock action to the Nuki and wait until it reports the target state.
  actuate(action, why) {
    if (!this.nukiId) return Promise.reject(new Error(this.mode === 'bridge' ? 'no lock found on the Nuki Bridge yet' : 'Nuki device ID not known yet (no MQTT message received from the lock)'));
    // The connection is down: refuse now, a command must never wait and reach the door later
    if (this.mode === 'external' && !(this.client && this.client.connected)) return Promise.reject(new Error('not connected to the MQTT broker — the command was not sent'));
    // unlatch = open the door (pull the latch); it is sent even when the lock is already unlocked
    const done = action === 'lock' ? (s) => s === 1 : action === 'unlatch' ? (s) => s === 5 || s === 7 : (s) => UNLOCKED_STATES.includes(s);
    if (action !== 'unlatch' && done(this.nukiState)) return Promise.resolve();
    const code = ACTIONS[action] || ACTIONS.unlock;
    const topic = this.mode === 'bridge' ? 'Bridge /lockAction' : `${this.prefix}/${this.nukiId}/lockAction`;
    this.log.info(`${{ lock: 'Locking', unlock: 'Unlocking', unlatch: 'Opening (unlatch)' }[action] || action} Nuki (${why}) → ${topic} = ${code}`);
    const op = { action: action === 'unlatch' ? 'unlock' : action, at: Date.now() };
    if (why === 'Home (Matter)' || why === 'Matter auto-relock') this.matterOp = op; else this.pluginOp = op;
    this.touchLock();
    if (this.mode === 'bridge') this.bridge.lockAction(code).catch((e) => this.log.warn(`Bridge: ${e.message}`));
    else this.publish(topic, String(code));
    const timeoutMs = (Number(this.lockCfg && this.lockCfg.actionTimeout) || 30) * 1000;
    return new Promise((resolve, reject) => {
      const w = {
        check: (s) => {
          if (done(s)) { clearTimeout(w.timer); this.stateWaiters.delete(w); resolve(); return; }
          if (s === 254) { clearTimeout(w.timer); this.stateWaiters.delete(w); reject(new Error('Nuki motor blocked')); }
        },
      };
      w.timer = setTimeout(() => {
        this.stateWaiters.delete(w);
        reject(new Error(`Nuki did not report ${action === 'lock' ? 'locked' : 'unlocked'} within ${timeoutMs / 1000} s — ${this.mode === 'bridge' ? 'is the Bridge connected to the lock?' : 'is "lock actions" allowed in the Nuki MQTT settings?'}`));
      }, timeoutMs);
      this.stateWaiters.add(w);
    });
  }

  onNukiState(raw) {
    const s = Number(raw);
    if (!Number.isFinite(s) || s === this.nukiState) return;
    const wasUnlocked = UNLOCKED_STATES.includes(this.nukiState);
    this.nukiState = s;
    if (s !== 1) this.touchLock();
    if (s === 254) this.log.warn('Nuki state: MOTOR BLOCKED — the lock is jammed');
    else this.log.info(`Nuki state: ${NUKI_STATE_NAMES[s] || s}`);
    // "Lock Jammed" sensor: Home automations trigger reliably on a sensor, unlike on the lock's jammed state
    if (this.alertSvc && this.alertSvc.jammed) {
      if (s === 254) { this.log.warn('ALERT: the lock is jammed'); this.setAlert('jammed', true); } else if (this.alertState.jammed) this.setAlert('jammed', false);
    }
    for (const w of [...this.stateWaiters]) w.check(s);
    this.pushLockState();
    const nowLocked = s === 1, nowUnlocked = UNLOCKED_STATES.includes(s);
    // Report as soon as the motor starts (unlocking / locking), not when it has finished — Home's notification comes sooner
    const early = (s === 2 || s === 7) && this.prevSettled === 1 ? 'unlock' : s === 4 && this.prevSettled === 3 ? 'lock' : null;
    if (early) { this.earlyOp = { action: early, at: Date.now() }; this.reportOperation(early); }
    const settled = nowLocked && this.prevSettled === 3 ? 'lock' : nowUnlocked && this.prevSettled === 1 ? 'unlock' : null;
    const already = this.earlyOp && this.earlyOp.action === settled && Date.now() - this.earlyOp.at < 30000;
    if (settled && !already) this.reportOperation(settled);
    if (settled) this.earlyOp = null;
    if (nowLocked || nowUnlocked) this.prevSettled = s === 1 ? 1 : 3;
    if (s === 1) { clearTimeout(this.relockTimer); this.relockTimer = null; }
    if (UNLOCKED_STATES.includes(s) && !wasUnlocked) this.armRelock('unlocked');
  }

  // Lock/unlock that did not come through Matter (Nuki app, keypad, fingerprint, button, plugin auto-lock):
  // send a Matter LockOperation event so Home shows "locked/unlocked" notifications, like a native lock.
  reportOperation(action) {
    if (!this.matter) return;
    const fresh = (op) => op && op.action === action && Date.now() - op.at < 60000;
    if (fresh(this.matterOp)) { this.matterOp = null; return; } // Home command — matter.js already reported it
    const byPlugin = fresh(this.pluginOp);
    this.pluginOp = null;
    clearTimeout(this.opTimer);
    // No fixed wait when it is already known who did it; otherwise a short wait for the lock's action event
    const known = byPlugin || (this.lastEvent && Date.now() - this.lastEvent.at < 15000);
    this.opTimer = setTimeout(() => {
      const ev = this.lastEvent && Date.now() - this.lastEvent.at < 15000 ? this.lastEvent : null;
      let source = 1; // Manual
      if (byPlugin) source = 4; // Auto (plugin auto-lock)
      else if (ev && ev.codeId > 0) source = 3; // Keypad (code / fingerprint)
      else if (ev && ev.trigger === 2) source = 5; // Button on the lock
      else if (ev && (ev.trigger === 3 || ev.trigger === 6)) source = 4; // Auto (Nuki timer / auto lock)
      else if (ev && ev.trigger === 0) source = 2; // Nuki app (Bluetooth)
      // Apple Home drops a lock event that names a user, so it is always sent without one
      const who = null;
      this.lastEvent = null;
      this.matter.reportOperation(action, source, who ? who.userIndex : null, who ? who.credIndex : null).catch((e) => this.log.warn(`Matter lock: could not report ${action}: ${e.message}`));
    }, known ? 0 : (this.opWaitMs ?? 600));
  }

  // ---------- MQTT ----------

  eventTopic() {
    return `${this.prefix}/${this.config.deviceId || '+'}/lockActionEvent`;
  }

  stateTopic() {
    return `${this.prefix}/${this.config.deviceId || '+'}/state`;
  }

  batteryTopic() {
    return `${this.prefix}/${this.config.deviceId || '+'}/+`;
  }

  // Nuki MQTT: batteryChargeState (0-100), batteryCharging (true/false), batteryCritical (true/false)
  onBattery(field, raw) {
    const b = this.battery;
    const v = String(raw).trim().toLowerCase();
    const before = JSON.stringify(b);
    if (field === 'batteryChargeState') { const n = Number(v); if (Number.isFinite(n)) b.percent = Math.max(0, Math.min(100, n)); }
    else if (field === 'batteryCharging') b.charging = v === 'true' || v === '1';
    else if (field === 'batteryCritical') b.critical = v === 'true' || v === '1';
    else return;
    if (JSON.stringify(b) === before) return;
    this.log.info(`Nuki battery: ${b.percent ?? '?'}%${b.charging ? ', charging' : ''}${b.critical ? ', CRITICAL' : ''}`);
    this.updateHapBattery();
    this.lockBatteryAlert();
    if (this.matter) this.matter.setBattery(b).catch((e) => this.log.warn(`Matter lock: could not update battery: ${e.message}`));
  }

  learnId(topic) {
    if (this.nukiId) return;
    const parts = topic.split('/');
    if (parts.length >= 3 && parts[0] === this.prefix) {
      this.nukiId = parts[1];
      this.log.info(`Nuki device ID: ${this.nukiId}`);
    }
  }

  onMqtt(topic, payload, retained) {
    if (!retained) { this.lastSeen = new Date().toISOString(); if (!this.statusTimer || Date.now() - (this.statusAt || 0) > 60000) { this.statusAt = Date.now(); this.writeStatus(); } }
    if (topic.endsWith('/keypadBatteryCritical') && topicMatches(this.batteryTopic(), topic)) {
      this.onKeypadBattery(payload);
    } else if (topicMatches(this.eventTopic(), topic)) {
      this.learnId(topic);
      if (!retained && this.eventsTrusted()) this.handle(payload);
    } else if (topicMatches(this.stateTopic(), topic)) {
      this.learnId(topic);
      this.onNukiState(payload);
    } else if ((this.lockCfg || this.hapLock) && topicMatches(this.batteryTopic(), topic) && /^battery/.test(topic.split('/').pop())) {
      this.onBattery(topic.split('/').pop(), payload);
    } else {
      const field = topic.split('/').pop();
      if (/theft|tamper|moved|removed/i.test(field)) {
        if (!retained && !['', '0', 'false', 'off'].includes(String(payload).toLowerCase())) this.keypadMoved(`MQTT ${field} = ${payload}`);
      } else {
        this.seenTopics = this.seenTopics || new Set();
        if (!this.seenTopics.has(field)) { this.seenTopics.add(field); this.log.debug(`MQTT topic ${topic} = ${payload}`); }
      }
    }
  }

  // Without a login on the built-in broker, any device on the network can send a "fingerprint" message.
  // Such events must not turn on a switch that disarms an alarm, so they are ignored until there is a login.
  eventsTrusted() {
    if (!this.broker || this.broker.hasLogin()) return true;
    if (Date.now() - (this.untrustedAt || 0) > 600000) {
      this.untrustedAt = Date.now();
      this.log.warn('Ignored a door event (fingerprint / code / person): the built-in MQTT broker has no user name and password, so anyone on your network could have sent it. Open the plugin settings, step 2, press "Create a login", and enter it in the Nuki app too.');
    }
    return false;
  }

  publish(topic, payload) {
    if (this.broker) this.broker.publish(topic, Buffer.from(payload), false, null);
    // qos 0: never kept for later, not by this client and not by the broker. A door must not open long after the tap.
    else if (this.client && this.client.connected) this.client.publish(topic, payload, { qos: 0 });
  }

  async startBroker() {
    const c = this.config;
    const port = portOr(c.brokerPort, 1883, 'The built-in broker port', this.log);
    const filter = this.eventTopic();
    this.broker = new MiniBroker({ username: c.username, password: c.password });
    const fs = require('fs');
    const store = require('path').join(this.api.user.storagePath(), 'nuki-mqtt-events-retained.json');
    try {
      const saved = JSON.parse(fs.readFileSync(store, 'utf8'));
      for (const [t, b64] of Object.entries(saved)) if (this.broker.hasLogin() || !COMMAND.test(t)) this.broker.retained.set(t, Buffer.from(b64, 'base64')); // no stored lock commands without a login
    } catch (e) { /* first run */ }
    // Last known lock state from before the restart
    for (const [t, b] of this.broker.retained) {
      if (t.endsWith('/keypadBatteryCritical') && topicMatches(this.batteryTopic(), t)) this.onKeypadBattery(b.toString());
      else if (topicMatches(this.stateTopic(), t)) { this.learnId(t); this.onNukiState(b.toString().trim()); }
      else if ((this.lockCfg || this.hapLock) && topicMatches(this.batteryTopic(), t)) this.onBattery(t.split('/').pop(), b.toString());
    }
    let saveTimer = null;
    this.broker.on('retainChanged', () => {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        const out = {};
        for (const [t, b] of this.broker.retained) out[t] = b.toString('base64');
        fs.writeFile(store, JSON.stringify(out), () => {});
      }, 2000);
    });
    this.broker.on('warn', (m) => this.log.warn(`Broker: ${m}`));
    this.broker.on('clientConnected', (cl) => {
      this.log.info(`Broker: client "${cl.id}" connected from ${cl.socket.remoteAddress}`);
      if (/^Nuki_/i.test(cl.id)) { this.nukiOnline = true; this.nukiOnlineAt = Date.now(); }
    });
    this.broker.on('clientDisconnected', (cl) => {
      this.log.info(`Broker: client "${cl.id}" disconnected`);
      if (/^Nuki_/i.test(cl.id)) this.nukiOnline = false;
    });
    this.broker.on('message', (topic, payload, from) => {
      if (from === null) return; // our own publishes
      this.onMqtt(topic, payload.toString().trim(), false);
    });
    try {
      await this.broker.listen(port, '0.0.0.0');
      this.log.info(`Built-in MQTT broker listening on port ${port}${c.username ? ' (login required)' : ' (no login)'} — waiting for ${filter}`);
      if (!this.broker.hasLogin()) {
        this.log.error('ACTION NEEDED: the built-in MQTT broker has no full login (username and password). The fingerprint, code and person sensors and switches do NOT work until there is one, and lock commands from other devices are blocked. Open the plugin settings, step 2, press "Create a login", save, restart Homebridge, and enter the same details in the Nuki app.');
      }
    } catch (e) {
      this.log.error(`Could not start the built-in MQTT broker on port ${port}: ${e.message}. Is another MQTT broker already using this port?`);
    }
  }

  connect() {
    const mqtt = require('mqtt');
    const c = this.config;
    const a = brokerAddress(c.host);
    const port = portOr(c.port, portOr(a.port, 1883, 'The port in the broker address', this.log), 'The external broker port', this.log);
    const where = `${a.host}:${port}`; // for the log: never the login
    const topics = [this.eventTopic()];
    if (this.lockCfg || this.hapLock) topics.push(this.stateTopic(), this.batteryTopic());
    else if (this.keypadCfg) topics.push(`${this.prefix}/${this.config.deviceId || '+'}/keypadBatteryCritical`);
    this.client = mqtt.connect({
      protocol: 'mqtt',
      host: a.host,
      port,
      username: c.username || a.username || undefined,
      password: c.password || a.password || undefined,
      clientId: `hb-nuki-events-${Math.random().toString(16).slice(2, 8)}`,
      reconnectPeriod: 5000,
      queueQoSZero: false, // nothing waits for the next connection
    });
    this.client.on('connect', () => {
      this.log.info(`Connected to ${where}, listening on ${topics.join(', ')}`);
      this.client.subscribe(topics, { qos: 0 });
      // An auto-lock that could not be sent: start again with the state the lock reports now (locking late is safe)
      if (this.relockOnConnect) {
        this.relockOnConnect = false;
        setTimeout(() => this.armRelock('the connection is back'), 2000);
      }
    });
    this.client.on('error', (e) => this.log.warn('MQTT error:', e.message));
    this.client.on('message', (topic, buf, packet) => {
      this.onMqtt(topic, buf.toString().trim(), !!packet.retain);
    });
  }

  // ---------- Nuki Bridge (HTTP API) — locks without MQTT, e.g. Smart Lock 2.0 ----------

  startBridge() {
    const { NukiBridge } = require('./bridge');
    const b = this.config.bridge || {};
    if (!b.token) { this.log.error('Bridge: no token — copy it from the Nuki app (Bridge → Manage Bridge → HTTP API) into the settings'); return; }
    this.bridge = new NukiBridge({
      host: b.host, port: portOr(b.port, 8080, 'The Bridge port', this.log), token: b.token, plainToken: b.plainToken,
      nukiId: this.config.deviceId, callbackPort: portOr(b.callbackPort, 8891, 'The callback port', this.log), callbackHost: b.callbackHost,
      pollSeconds: b.pollSeconds, log: this.log,
    });
    this.bridge.on('device', (d) => {
      // Same hex ID as in MQTT topics and the Nuki app (the Bridge gives it in decimal)
      const hex = Number(d.nukiId).toString(16).toUpperCase();
      if (!this.config.deviceId) this.nukiId = hex;
      this.writeStatus();
    });
    this.bridge.on('state', (s, from) => this.onBridgeState(s, from));
    this.bridge.start().catch((e) => this.log.error(`Bridge: ${e.stack || e.message}`));
  }

  onBridgeState(s, from) {
    this.lastSeen = new Date().toISOString();
    if (!this.nukiOnline) { this.nukiOnline = true; this.nukiOnlineAt = Date.now(); }
    if (!this.statusAt || Date.now() - this.statusAt > 60000) { this.statusAt = Date.now(); this.writeStatus(); }
    if (this.config.logEvents !== false && from === 'callback') this.log.debug(`Bridge callback: ${JSON.stringify(s)}`);
    if (s.state != null) this.onNukiState(String(s.state));
    if (this.lockCfg || this.hapLock) {
      if (s.batteryChargeState != null) this.onBattery('batteryChargeState', String(s.batteryChargeState));
      if (s.batteryCharging != null) this.onBattery('batteryCharging', String(s.batteryCharging));
      if (s.batteryCritical != null) this.onBattery('batteryCritical', String(s.batteryCritical));
    }
    if (s.keypadBatteryCritical != null) this.onKeypadBattery(String(s.keypadBatteryCritical));
    // Nuki door sensor (if there is one): 2 closed, 3 open — otherwise the "Door Open" switch from Home automations
    const ds = Number(s.doorsensorState);
    if (this.lockCfg && (ds === 2 || ds === 3) && (this.config.bridge || {}).doorSensor !== false) this.setDoor(ds === 3, 'Nuki door sensor');
  }

  handle(payload) {
    const p = payload.split(',').map((x) => Number(x));
    const [action, trigger, authId, codeId, extra] = p;
    this.lastEvent = { action, trigger, authId, codeId, at: Date.now() };
    this.touchLock();
    if (this.config.logEvents !== false) {
      this.log.info(`Event "${payload}" → action=${action} trigger=${trigger} authId=${authId} codeId=${codeId} extra=${extra}`);
    }
    if (this.config.personSensors && [1, 3, 5].includes(action) && (authId || codeId)) this.personOpened({ authId, codeId });
    // Keypad actions (code / fingerprint) carry a non-zero code ID
    const fromKeypad = codeId > 0;
    if (!fromKeypad) return;
    this.keypadPress(extra);
    for (const sw of this.switches) {
      if (!sw.actions.includes(action)) continue;
      if (!sw.sources.includes(extra)) continue;
      if (sw.codeIds.length && !sw.codeIds.includes(codeId)) continue;
      this.pulse(sw, payload);
    }
  }

  pulse(sw, why) {
    this.log.info(`"${sw.def.name}" triggered (${why})`);
    clearTimeout(sw.timer);
    this.set(sw, true);
    sw.timer = setTimeout(() => this.set(sw, false), Number(this.config.resetMs) || 1000);
  }

  set(sw, v) {
    sw.on = v;
    sw.svc.updateCharacteristic(this.api.hap.Characteristic.On, v);
  }
}

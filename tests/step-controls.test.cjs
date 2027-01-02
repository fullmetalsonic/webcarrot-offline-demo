'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Frozen oracles from openpilot/selfdrive/carrot at this official commit.
const OFFICIAL_SHA = '83e652968d38d47d7f5272bf7d3c24a28a9780be';
const OFFICIAL_PARAM_COUNT = 250;
const DEFAULT_FILE_KEY_COUNT = 245; // menu ∩ get_all_param_values_for_backup()
// web/js/pages/setting.js:781 and web/src/ui/components/numeric_stepper/numeric_stepper.js:18.
// Official config.py UNIT_CYCLE; this is the actual increment, not p.unit times it.
const EXPECTED_STEPS = [1, 2, 5, 10, 50, 100];
const SETTING_CONTROL_KINDS = ["toggle", "segmented", "select", "slider"];
const TESLA_FEATURES = ['TeslaAutoTurnSignals', 'TeslaCanTrafficStop', 'TeslaManualLaneSignals', 'TeslaModelDesireSignals', 'TeslaModelPathSignals', 'TeslaAutoSpeedLimit'];
const WEEKLY_TOGGLES = ['ManualTurnIndicator', ...TESLA_FEATURES.slice(1), 'CanfdBlinkerKick'];
// Source classification: pinned common/params_keys.h intersected with the settings schema.
const NATIVE_INT_KEYS = `AChangeCostStarting AdjustLaneOffset AlwaysLateral ApplyModelSpeed AutoBlinkerControl AutoCruiseControl AutoCurveSpeedFactor AutoCurveSpeedLowerLimit AutoEngage AutoGasCancelSpeed AutoGasSyncSpeed AutoGasTokSpeed AutoNaviCountDownMode AutoNaviRearCameraHoldDistance AutoNaviSpeedBumpEndDistance AutoNaviSpeedBumpSpeed AutoNaviSpeedBumpTime AutoNaviSpeedCtrlEnd AutoNaviSpeedCtrlMode AutoNaviSpeedDecelRate AutoNaviSpeedSafetyFactor AutoRoadSpeedAdjust AutoRoadSpeedLimitOffset AutoSpeedUptoRoadSpeedLimit AutoTurnControl AutoTurnControlRightLaneChange AutoTurnControlSpeedTurn AutoTurnControlTurnEnd AutoTurnMapChange BlinkerLatchedTurn CameraYawTrimDeg CancelButtonMode CanfdBlinkerKickMode CanfdDebug CanfdHDA2 CarrotCruiseAtcDecel CarrotCruiseDecel CarrotCruiseMode CarrotTireTrajectory CarrotUiRenderer CarrotWebMode CcncClusterDisplay CcncTrafficBackground CenterToFrontRatio ClusterHud ClusterHudBrightness ClusterHudCameraViewMode ClusterHudDebug ClusterHudEncoder ClusterHudMirror ClusterHudOrientation ClusterHudPanelLayout ClusterHudRadarDisplay ClusterHudRadarInfo ClusterHudRadarSourceColor ClusterHudScreenMode ClusterHudTheme ClusterNaviMapFps ClusterNaviMapTheme ClusterNaviMapType CommaPedalEnabled CruiseButtonLongDelay CruiseButtonMode CruiseButtonTest1 CruiseButtonTest2 CruiseButtonTest3 CruiseCoastingPercent CruiseEcoControl CruiseGapLevels CruiseMaxVals0 CruiseMaxVals1 CruiseMaxVals2 CruiseMaxVals3 CruiseMaxVals4 CruiseMaxVals5 CruiseMaxVals6 CruiseOnDist CruiseSpeed1 CruiseSpeed2 CruiseSpeed3 CruiseSpeed4 CruiseSpeed5 CruiseSpeedUnit CruiseSpeedUnitBasic CustomSR CustomSteerDeltaDown CustomSteerDeltaDownLC CustomSteerDeltaUp CustomSteerDeltaUpLC CustomSteerMax DisableMinSteerSpeed DriverMonitoringMode DynamicTFollowLC EnableCornerRadar EnableRadarTracks HDPuse HapticFeedbackWhenSpeedCamera HardwareC3xLite HotspotOnBoot HyundaiCameraSCC IsLdwsCar JetlinkTransport LaneChangeBsd LaneChangeDelay LaneChangeNeedTorque LaneLineCheck LatMpcAccelCost LatMpcInputOffset LatMpcJerkCost LatMpcMotionCost LatMpcPathCost LatMpcSteeringRateCost LatSmoothSec LatSuspendAngleDeg LateralTorqueAccelFactor LateralTorqueCustom LateralTorqueFriction LateralTorqueKd LateralTorqueKf LateralTorqueKiV LateralTorqueKpV LeadAccelResponse LeadAccelResponseTF1 LeadAccelResponseTF2 LeadAccelResponseTF3 LeadAccelResponseTF4 LfaButtonMode LongActuatorDelay LongTuningKf LongTuningKiV LongTuningKpV MapTurnSpeedFactor MapboxStyle MaxAngleFrames MaxTimeOffroadMin ModeLimiterSync MuteDoor MuteSeatbelt MyDrivingMode MyDrivingModeAuto NNFF OnnxBsdEnabled OnnxBsdIntervalMs OnnxBsdSmoothingMs OnnxBsdThreshold OnnxLaneIntervalMs OnnxLaneThreshold PaddleMode PathOffset RecordRoadCam ShareData ShowCameraWithCluster ShowCustomBrightness ShowDateTime ShowDebugUI ShowDeviceState ShowLaneInfo ShowModelView ShowPathColor ShowPathColorCruiseOff ShowPathColorLane ShowPathMode ShowPathModeLane ShowPlotMode ShowRadarInfo ShowTpms SignalAssistMode SoftwareMenu SoundVolumeAdjust SoundVolumeAdjustEngage SpeedFromPCM SpeedTFFactor SteerActuatorDelay SteerRatioRate StopDistanceCarrot StoppingAccel TFollowDecelBoost TFollowGap1 TFollowGap2 TFollowGap3 TFollowGap4 TeslaBlindspotAlert TeslaStalkFullTap TeslaStalkHalfTap TeslaStalkHoldAction TeslaWheelHoldAction TeslaWheelLeftHold TeslaWheelLeftTap TeslaWheelRightHold TeslaWheelRightTap TrafficLightDetectMode TrafficStopDistanceAdjust TurnSpeedControlMode UseLaneLineCurveSpeed UseLaneLineSpeed VEgoStopping VehicleNaviAtcHighwaySpeed VehicleNaviAtcMode VehicleNaviAtcRightLaneChange VehicleNaviAtcTurnEnd VehicleNaviAtcTurnSpeed VehicleNaviCanControl VehicleNaviCurveCtrlEnd VehicleNaviCurveSpeedFactor VehicleSpeedCameraControlMode VehicleSpeedCameraDistanceTime`.split(' ');
// Frozen outputs from the official params.py restore_param_values_from_backup/get_param_values.
// The native boundary enforces signed int32; UI direct-entry Math.round is a different stage.
const INT_RESTORE_CASES = [
  ['2.5', 2], ['3.5', 4], ['-2.5', -2], ['-3.5', -4], [2.5, 2], [3.5, 4], [-2.5, -2], [-3.5, -4],
  ['+2.5', 2], ['2.5e0', 2], ['1e1', 10], [true, 1], [false, 0], [2147483647, 2147483647],
  [-2147483648, -2147483648], ['2147483647', 2147483647], ['-2147483648', -2147483648],
  [2147483648, null], [-2147483649, null], ['2147483647.4', 2147483647], ['2147483647.5', null],
  ['-2147483648.5', -2147483648], ['-2147483648.6', null], [null, null], [{}, null], [[4], null],
  ['', null], [' ', null], ['0x4', null], ['NaN', null], ['1e999', null], ['1_0', 10], ['1_0.5', 10],
  ['4__0', null], ['4_.0', null], ['4._0', null], ['4e_0', null], ['٤.٥', 4], ['４.５', 4],
  ['𝟜.𝟝', 4], ['٤e٠', 4], ['\u00854\u0085', 4], ['\u001c4\u001c', null],
];
// Official pyproject.toml pins Python >=3.12.3,<3.13: its Unicode 15 decimal blocks, not the browser's version.
const SOURCE_UNICODE15_ZEROES = [
  0x30, 0x660, 0x6f0, 0x7c0, 0x966, 0x9e6, 0xa66, 0xae6, 0xb66, 0xbe6, 0xc66, 0xce6, 0xd66, 0xde6,
  0xe50, 0xed0, 0xf20, 0x1040, 0x1090, 0x17e0, 0x1810, 0x1946, 0x19d0, 0x1a80, 0x1a90, 0x1b50,
  0x1bb0, 0x1c40, 0x1c50, 0xa620, 0xa8d0, 0xa900, 0xa9d0, 0xa9f0, 0xaa50, 0xabf0, 0xff10,
  0x104a0, 0x10d30, 0x11066, 0x110f0, 0x11136, 0x111d0, 0x112f0, 0x11450, 0x114d0, 0x11650,
  0x116c0, 0x11730, 0x118e0, 0x11950, 0x11c50, 0x11d50, 0x11da0, 0x11f50, 0x16a60, 0x16ac0,
  0x16b50, 0x1d7ce, 0x1d7d8, 0x1d7e2, 0x1d7ec, 0x1d7f6, 0x1e140, 0x1e2f0, 0x1e4f0, 0x1e950, 0x1fbf0,
];
const POST_SOURCE_UNICODE_ZEROES = [0x10d40, 0x116d0, 0x11bf0, 0x11de0, 0x16130, 0x16d70, 0x1ccf0, 0x1e5f1];

function getSettingControlConfig(p) {
  // A parameter pins its control with a "control" field in
  // carrot_settings.json; otherwise the kind is inferred from its range below.
  const override = SETTING_CONTROL_KINDS.includes(p?.control) ? { kind: p.control } : {};
  const min = Number(p?.min);
  const max = Number(p?.max);
  const unit = Math.max(1, Number(p?.unit) || 1);
  const optionCount = Number.isFinite(min) && Number.isFinite(max) ? Math.floor(max - min + 1) : 0;
  let kind = override.kind || "slider";

  if (!override.kind) {
    if (min === 0 && max === 1) {
      kind = "toggle";
    } else if (Number.isInteger(min) && Number.isInteger(max) && optionCount >= 2 && optionCount <= 4) {
      kind = "segmented";
    } else if (Number.isInteger(min) && Number.isInteger(max) && optionCount > 4 && optionCount <= 8) {
      kind = "select";
    } else {
      kind = "slider";
    }
  }

  return { kind, min, max, unit, optionCount };
}

function clampValue(value, min, max) {
  let next = value;
  if (Number.isFinite(min)) next = Math.max(next, min);
  if (Number.isFinite(max)) next = Math.min(next, max);
  return next;
}

function nextStepValue(options = {}) {
  const step = Number(options.step);
  const sign = Number(options.sign);
  const min = Number(options.min);
  const max = Number(options.max);

  let current = Number(options.current);
  if (!Number.isFinite(current)) current = Number(options.fallback);
  if (!Number.isFinite(current)) current = Number.isFinite(min) ? min : 0;
  if (!Number.isFinite(step) || !Number.isFinite(sign)) return current;

  let next = clampValue(current + sign * step, min, max);
  // Matches the long-standing renderer rule: only snap to whole numbers when
  // the parameter and the step are themselves whole numbers.
  if (Number.isInteger(min) && Number.isInteger(max) && Number.isInteger(step)) {
    next = Math.round(next);
  }
  return next;
}

// web/js/pages/setting.js:846. Server examples in server/tests/test_settings_schema.py
// independently pin 1 -> 31 and 30 -> 31.
function normalizeSettingNumericValue(raw, p, previous = null) {
  const text = String(raw).trim();
  if (!text || !Number.isFinite(Number(text))) return null;
  const min = Number(p.min);
  const max = Number(p.max);
  let next = Math.max(min, Math.min(max, Number(text)));
  if (Number.isInteger(min) && Number.isInteger(max)) next = Math.round(next);
  const nonzeroMin = Number(p.nonzero_min);
  if (next > 0 && next < nonzeroMin) {
    next = previous !== null && next < previous ? 0 : nonzeroMin;
  }
  return next;
}


function loadDemo({ storage = new Map(), storageBlocked = false, storageFailure = {}, session = new Map(), sessionFailure = {}, hosted = false, search = '', href, startup: executeStartup = false, navEntries = [] } = {}) {
  const html = fs.readFileSync(process.env.WEBCARROT_TEST_HTML || path.join(__dirname, '..', 'index.html'), 'utf8');
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const startup = 'initializeBackup();render();initNavHistory();checkForUpdate();';
  assert.equal(script.split(startup).length, 2, 'Only browser startup is suppressed');
  const nodes = new Map(), listeners = new Map(), timers = new Map();
  const confirmations = [], downloads = [], navigations = [];
  let confirmAnswer = true, now = 1000, timerId = 0;
  let exportedBlob;
  function listen(owner, type, listener) {
    const key = `${owner}:${type}`;
    if (!listeners.has(key)) listeners.set(key, []);
    listeners.get(key).push(listener);
  }
  function schedule(callback, delay) {
    timers.set(++timerId, { callback, time: now + delay });
    return timerId;
  }
  function advance(ms) {
    const end = now + ms;
    while (timers.size) {
      const [id, timer] = [...timers].sort((a, b) => a[1].time - b[1].time)[0];
      if (timer.time > end) break;
      now = timer.time;
      timers.delete(id);
      timer.callback();
    }
    now = end;
  }
  function element(id = '') {
    if (nodes.has(id)) return nodes.get(id);
    const node = {
      id, hidden: true, disabled: false, textContent: '', innerHTML: '', value: '', style: {}, dataset: {}, isConnected: true,
      addEventListener(type, listener) { listen(id, type, listener); },
      setAttribute() {}, focus() {}, querySelector() { return element('query-' + id); },
      querySelectorAll() { return []; }, insertAdjacentHTML() {}, classList: { toggle() {}, add() {}, remove() {} },
      click() { if (this.download) downloads.push({ name: this.download, blob: exportedBlob }); }, remove() {},
    };
    nodes.set(id, node);
    return node;
  }
  const document = {
    addEventListener(type, listener) { listen('document', type, listener); },
    getElementById: element, querySelectorAll() { return []; },
    createElement() { return element('download'); }, body: { style: {}, classList: { toggle() {} }, append() {} },
  };
  class TestURL extends URL {}
  TestURL.createObjectURL = blob => { exportedBlob = blob; return 'blob:step-test'; };
  TestURL.revokeObjectURL = () => {};
  class TestDate extends Date {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return now; }
  }
  const localStorage = {
    getItem(key) { if (storageBlocked || storageFailure.readKeys?.includes(key)) throw new Error('storage blocked'); return storage.get(key) ?? null; },
    setItem(key, value) { if (storageBlocked || storageFailure.writeKeys?.includes(key)) throw new Error('storage blocked'); storage.set(key, String(value)); },
    removeItem(key) { if (storageBlocked || storageFailure.removeKeys?.includes(key)) throw new Error('storage blocked'); storage.delete(key); },
  };
  const sessionStorage = {
    getItem(key) { if (sessionFailure.read || sessionFailure.readKeys?.includes(key)) throw new Error('session read blocked'); return session.get(key) ?? null; },
    setItem(key, value) { if (sessionFailure.write || sessionFailure.writeKeys?.includes(key)) throw new Error('session quota exceeded'); session.set(key, String(value)); },
    removeItem(key) { if (sessionFailure.remove || sessionFailure.removeKeys?.includes(key)) throw new Error('session removal blocked'); session.delete(key); },
  };
  const location = new TestURL(href || ((hosted ? 'https://fullmetalsonic.github.io/webcarrot-offline-demo/' : 'https://example.invalid/') + search));
  location.assign = url => navigations.push(url);
  const historyEntries = structuredClone(navEntries), historyURLs = [];
  function updateHistoryURL(url) {
    if (url === undefined || url === null) return;
    location.href = new URL(url, location.href).href;
    historyURLs.push(location.href);
  }
  const history = {
    get state() { return historyEntries.at(-1); },
    pushState(entry, title, url) { historyEntries.push(entry); updateHistoryURL(url); },
    replaceState(entry, title, url) { if (historyEntries.length) historyEntries.pop(); historyEntries.push(entry); updateHistoryURL(url); },
    back() {
      if (historyEntries.length < 2) return;
      historyEntries.pop();
      dispatch('popstate', null, { state: this.state }, 'window');
    },
    go(delta) { while (delta++ < 0 && historyEntries.length > 1) historyEntries.pop(); dispatch('popstate', null, { state: this.state }, 'window'); },
  };
  const context = vm.createContext({
    document, Blob, TextEncoder, TextDecoder, CompressionStream, DecompressionStream, atob, btoa, URL: TestURL, Date: TestDate, localStorage, sessionStorage, AbortController, crypto: require('node:crypto').webcrypto,
    fetch: async () => ({ ok: true, json: async () => ({ tag_name: 'v1.0.0', assets: [] }) }),
    setTimeout: schedule, clearTimeout: id => timers.delete(id),
    confirm(message) { confirmations.push(message); return confirmAnswer; },
    history,
    location,
    window: { localStorage, sessionStorage, addEventListener(type, listener) { listen('window', type, listener); }, scrollTo() {} },
  });
  vm.runInContext(executeStartup ? script : script.replace(startup, ''), context);
  const run = source => vm.runInContext(source, context);
  if (!executeStartup) run("initializeBackup();state.tab='drive';initNavHistory()");
  const params = JSON.parse(run('JSON.stringify(PARAMS)'));
  const numeric = params.filter(p => p.name !== 'SoundLanguageSetting' && getSettingControlConfig(p).kind === 'slider');
  function dispatch(type, target, data = {}, owner = 'document') {
    const event = { target, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {}, ...data };
    event.completion = Promise.all((listeners.get(`${owner}:${type}`) || []).map(listener => listener(event)));
    return event;
  }
  const button = dataset => ({ dataset, closest() { return this; }, classList: { add() {}, remove() {} } });
  const click = (dataset, data = {}) => dispatch('click', button(dataset), { detail: 0, ...data });
  const control = p => run(`settingControl(BY_NAME.get(${JSON.stringify(p.name)}))`);
  const card = p => run(`settingCard(BY_NAME.get(${JSON.stringify(p.name)}))`);
  function setRaw(name, value) { run(`state.backup[${JSON.stringify(name)}]=${JSON.stringify(String(value))}`); }
  function selectStep(p, factor) {
    for (let i = 0; i < EXPECTED_STEPS.length; i++) {
      const match = card(p).match(/data-mult="[^"]+">x(\d+)<\/button>/);
      assert.ok(match, p.name + ': numeric multiplier button exists');
      if (Number(match[1]) === factor) return;
      click({ mult: p.name });
    }
    assert.fail(p.name + ': cannot select x' + factor);
  }
  function press(p, sign) {
    const values = [...control(p).matchAll(/data-delta="([^"]+)"/g)].map(match => Number(match[1]));
    assert.equal(values.length, 2, p.name + ': two step buttons for a valid value');
    click({ step: p.name, delta: String(values[sign > 0 ? 1 : 0]) });
  }
  const param = name => params.find(p => p.name === name);
  function chooseFile(file) {
    const input = element('fileInput');
    input.files = file ? [file] : [];
    input.value = file?.name || '';
    return dispatch('change', input, {}, 'fileInput').completion;
  }
  async function importText(text, name = 'fixture.json') {
    await chooseFile({ name, text: async () => text });
  }
  async function exportedText() {
    const before = downloads.length;
    click({ action: 'export' });
    assert.equal(downloads.length, before + 1, 'export action creates one actual Blob download');
    return downloads.at(-1).blob.text();
  }
  function direct(p, value) {
    click({ edit: p.name });
    const input = element('choiceNumber');
    input.value = String(value);
    dispatch('click', element('choiceApply'), {}, 'choiceApply');
  }
  return { run, params, numeric, element, dispatch, click, button, advance, confirmations, downloads, navigations, session, sessionFailure, storageFailure, historyEntries, historyURLs, location, param,
    control, card, setRaw, selectStep, press, direct, chooseFile, importText, exportedText,
    importJson: fixture => importText(JSON.stringify(fixture)), confirmAnswer(value) { confirmAnswer = value; },
    async exported() { return JSON.parse(await exportedText()); } };
}

function validInitial(p) {
  return Number.isInteger(Number(p.default)) && p.default >= p.min && p.default <= p.max
    ? Number(p.default) : Number(p.min);
}

// Select the original Python web through its actual setting for the legacy editor oracles.
function loadLegacy(options) {
  const demo = loadDemo(options);
  demo.setRaw('CarrotWebMode', 0);
  assert.equal(demo.run('modernWeb()'), false);
  return demo;
}

test('Embedded settings schema and menu match the frozen official source', () => {
  const demo = loadDemo();
  assert.equal(demo.run('SOURCE_SHA'), OFFICIAL_SHA);
  const schemaDigest = createHash('sha256').update(demo.run('JSON.stringify(SCHEMA)')).digest('hex');
  // Frozen independently from carrot_settings.json Git blob cb84c8e53312dd80914b604b45aad364c616097f.
  assert.equal(schemaDigest, '2f9c7dffdf24fd3f08a960a5293e23f4763dcc73cf7d85c851b2afa125a2f009');
  const alwaysLateralDescriptions = {
    descr: "크루즈가 꺼져 있어도 자동 조향을 허용함.\n이 설정을 꺼도 작동 중인 크루즈의 조향은 유지됨.\nTesla는 정차 중에도 조향할 수 있음.",
    edescr: "Allow steering with cruise off. Disabling keeps steering during active cruise.\nTesla may steer at a standstill.",
    cdescr: "巡航关闭时仍允许辅助转向。关闭此项不影响巡航中的转向。\n特斯拉停车时也可能转向。",
  };
  for (const [field, text] of Object.entries(alwaysLateralDescriptions)) assert.equal(demo.param('AlwaysLateral')[field], text, 'AlwaysLateral.' + field);
  assert.equal(demo.params.length, OFFICIAL_PARAM_COUNT);
  assert.equal(demo.numeric.length, 107);
  assert.equal(demo.run('Object.values(CAR_CATALOG).flat().length'), 334);
});

test('Legacy web: All numeric rows expose the official six-step cycle, including narrow ranges', () => {
  const demo = loadLegacy();
  for (const p of demo.numeric) {
    demo.setRaw(p.name, validInitial(p));
    for (const factor of [...EXPECTED_STEPS, EXPECTED_STEPS[0]]) {
      assert.ok(demo.card(p).includes(`data-mult="${p.name}">x${factor}</button>`), p.name + ': x' + factor);
      demo.click({ mult: p.name });
    }
  }
  for (const p of demo.params.filter(p => !demo.numeric.some(n => n.name === p.name))) {
    assert.ok(!demo.card(p).includes(`data-mult="${p.name}"`), p.name + ': choices/toggles have no multiplier');
  }
});

test('Legacy web: Production +/- clicks match the official oracle for every numeric row, factor and bound', () => {
  const demo = loadLegacy();
  for (const p of demo.numeric) {
    for (const factor of EXPECTED_STEPS) {
      demo.setRaw(p.name, validInitial(p));
      demo.selectStep(p, factor);
      for (const current of new Set([p.min, p.min + 1, Math.round((p.min + p.max) / 2), p.max - 1, p.max])) {
        for (const sign of [-1, 1]) {
          demo.setRaw(p.name, current);
          const deltas = [...demo.control(p).matchAll(/data-delta="([^"]+)"/g)].map(match => Number(match[1]));
          assert.deepEqual(deltas, [-factor, factor], p.name + ': label is the actual increment');
          demo.press(p, sign);
          const stepped = nextStepValue({ current, fallback: p.default, step: factor, sign, min: p.min, max: p.max });
          const expected = normalizeSettingNumericValue(stepped, p, current);
          assert.equal(demo.run(`Number(state.backup[${JSON.stringify(p.name)}])`), expected,
            `${p.name} x${factor} ${current} ${sign > 0 ? '+' : '-'}`);
        }
      }
    }
  }
});

test('Legacy web: Numeric text dialogs normalize finite input and leave invalid input unchanged on every numeric row', () => {
  const demo = loadLegacy();
  for (const p of demo.numeric) {
    demo.setRaw(p.name, validInitial(p));
    demo.selectStep(p, 50);
    demo.click({ edit: p.name });
    const body = demo.element('choiceBody').innerHTML;
    assert.match(body, /<input\b[^>]*\btype="text"/);
    assert.doesNotMatch(body, /type="range"/);
    demo.run('closeChoice()');
    const read = () => demo.run(`state.backup[${JSON.stringify(p.name)}]`);
    for (const value of [p.min + 1, p.min - 1, p.max + 1, p.min + 0.6]) {
      demo.direct(p, value);
      assert.equal(read(), String(normalizeSettingNumericValue(value, p)), `${p.name}: direct ${value}`);
    }
    const previous = read();
    const dirty = demo.run('state.dirty.size');
    for (const invalid of ['', ' ', 'NaN', 'Infinity', '12x']) {
      demo.direct(p, invalid);
      assert.equal(read(), previous, `${p.name}: rejects ${JSON.stringify(invalid)}`);
      assert.equal(demo.run('state.dirty.size'), dirty);
      assert.equal(demo.element('choiceOverlay').hidden, true);
    }
  }
});

test('Legacy web: Center of gravity ratio matches fixed upstream gap boundaries and explicit-entry examples', async () => {
  const demo = loadLegacy(), p = demo.params.find(p => p.name === 'CenterToFrontRatio');
  assert.deepEqual([p.min, p.nonzero_min, p.max, p.default], [0, 31, 69, 0]);
  // Fixed expectations also check the frozen oracle rather than deriving every
  // expectation from the same normalization algorithm as production.
  for (const [factor, upFromZero, downFromMax] of [[1, 31, 68], [2, 31, 67], [5, 31, 64], [10, 31, 59], [50, 50, 0], [100, 69, 0]]) {
    demo.selectStep(p, factor);
    for (const [current, sign, expected] of [[0, 1, upFromZero], [0, -1, 0], [31, -1, 0], [69, -1, downFromMax], [69, 1, 69]]) {
      demo.setRaw(p.name, current);
      demo.press(p, sign);
      assert.equal(demo.run('Number(state.backup.CenterToFrontRatio)'), expected, `${current} ${sign} x${factor}`);
    }
  }
  demo.selectStep(p, 10);
  demo.setRaw(p.name, 40);
  demo.press(p, -1);
  assert.equal(demo.run('state.backup.CenterToFrontRatio'), '0', '40 - 10 skips the forbidden gap to zero');
  for (let value = 1; value <= 30; value++) {
    demo.direct(p, value);
    assert.equal(demo.run('state.backup.CenterToFrontRatio'), '31', `direct ${value} -> 31`);
    demo.dispatch('change', { dataset: { raw: p.name }, value: String(value) });
    assert.equal(demo.run('state.backup.CenterToFrontRatio'), '31', `raw ${value} -> 31`);
  }
  for (const value of [0, 31, 40, 60, 69]) {
    demo.direct(p, value);
    assert.equal(demo.run('state.backup.CenterToFrontRatio'), String(value));
  }
  demo.click({ default: p.name });
  assert.equal(demo.run('state.backup.CenterToFrontRatio'), '0');
  assert.ok(demo.control(p).includes('0 · 차량 기본'));
  assert.ok(demo.card(p).includes('default=0 · 차량 기본'));
  assert.equal((await demo.exported()).CenterToFrontRatio, '0');
});

test('Imported gap values stay byte-for-value intact until an explicit edit', async () => {
  const demo = loadDemo(), p = demo.params.find(p => p.name === 'CenterToFrontRatio');
  for (let value = 1; value <= 30; value++) {
    for (const raw of [value, String(value)]) {
      const backup = { CenterToFrontRatio: raw, CenterToFrontRatioEnabled: true, DisableDM: { nested: [false, null] }, FutureUnknown: ['kept'] };
      await demo.importJson(backup);
      demo.selectStep(p, 5);
      demo.run('openChoice("CenterToFrontRatio");closeChoice()');
      assert.deepEqual(await demo.exported(), backup);
      assert.equal(demo.run('state.dirty.size'), 0);
      demo.press(p, 1);
      assert.deepEqual(await demo.exported(), { ...backup, CenterToFrontRatio: String(value + 5 < 31 ? 31 : value + 5) });
    }
  }
});

test('Official additions retain menu paths, detail visibility, search and control kinds', () => {
  const demo = loadLegacy();
  assert.equal(demo.param('PaddleMode').max, 3, 'personal fork mode 4 is excluded');
  for (const [name, path] of [
    ['CenterToFrontRatio', ['DRIVING', 'STEER', 'STEER_FEEL']],
    ['TeslaAutoTurnSignals', ['DRIVING', 'TESLA', 'TESLA_FEATURES']],
    ['CanfdBlinkerKick', ['VEHICLE', 'VEH_INDICATORS', 'INDICATOR_OUTPUT']],
    ['ManualLaneChangeIndicator', ['VEHICLE', 'VEH_INDICATORS', 'INDICATOR_AUTO']],
    ['CommaPedalEnabled', ['VEHICLE', 'VEH_DEVICE']],
  ]) assert.deepEqual(JSON.parse(demo.run(`JSON.stringify(paramPath(${JSON.stringify(name)}).map(x=>x.id))`)), path);
  for (const name of ['ManualLaneChangeIndicator', 'ModelDesireIndicator', 'ModelPathIndicator', 'CommaPedalEnabled', 'TeslaAutoTurnSignals', 'CanfdBlinkerKick']) {
    const p = demo.param(name);
    assert.ok(demo.control(p).includes('role="switch"'), name);
    assert.equal(p.default, 0);
  }
  assert.deepEqual(JSON.parse(demo.run('JSON.stringify(detailParams("AutoTurnControl").map(p=>p.name))')), ['AutoTurnControl', 'AutoTurnControlRightLaneChange']);
  assert.equal(demo.run('SCHEMA.menu.flatMap(c=>flatten(c)).some(x=>x.names.includes("AutoTurnControlRightLaneChange"))'), false);
  demo.run('handleAction("detail:AutoTurnControl")');
  assert.ok(demo.run('renderSettings()').includes('data-param="AutoTurnControlRightLaneChange"'));
  demo.run('state.search="AutoTurnControlRightLaneChange"');
  assert.ok(demo.run('foundParams().some(p=>p.name==="AutoTurnControlRightLaneChange")'));
  const hud = demo.param('ClusterHudScreenMode');
  assert.equal(hud.max, 7);
  assert.equal(hud.control, 'select');
  assert.ok(demo.control(hud).includes('data-choice="ClusterHudScreenMode"'));
  demo.run('openChoice("ClusterHudScreenMode")');
  assert.deepEqual([...demo.element('choiceBody').innerHTML.matchAll(/data-choice-value="([^"]+)"/g)].map(match => Number(match[1])), [-1, 0, 1, 2, 3, 4, 5, 6, 7]);
  demo.run('closeChoice()');
  for (const value of [6, 7]) {
    demo.click({ choice: 'ClusterHudScreenMode' });
    demo.click({ choiceValue: String(value) });
    assert.equal(demo.run('state.backup.ClusterHudScreenMode'), String(value));
    assert.equal(demo.element('choiceOverlay').hidden, true);
  }
});

test('Weekly additions retain the official menu order, full descriptions and warnings through navigation', () => {
  const demo = loadDemo();
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.match(html, /\.setting-descr\{[^}]*line-height:1\.7[;}]/, 'official description row spacing');
  demo.click({ action: 'cat:DRIVING' });
  assert.match(demo.element('screen').innerHTML, /data-action="group:START_AUTO"/);
  assert.match(demo.element('screen').innerHTML, /data-action="group:TESLA"/);
  assert.match(demo.element('screen').innerHTML, /data-action="group:STEER"/);
  for (const [group, sections] of [
    ['START_AUTO', [
      ['시작 동작', ['AlwaysLateral', 'AutoEngage', 'DisableMinSteerSpeed']],
      ['오토크루즈', ['AutoCruiseControl', 'SoftHoldOnCancel', 'AutoGasTokSpeed', 'AutoGasCancelSpeed', 'AutoGasSyncSpeed', 'CruiseOnDist']],
    ]],
    ['TESLA', [['Tesla 기능', [...TESLA_FEATURES, 'TeslaSpeedSync', 'TeslaDashSpeed', 'TeslaWheelHoldAction', 'TeslaStalkHoldAction', 'TeslaWheelLeftTap', 'TeslaWheelRightTap', 'TeslaWheelLeftHold', 'TeslaWheelRightHold', 'TeslaStalkHalfTap', 'TeslaStalkFullTap', 'TeslaBlindspotAlert', 'TeslaBlindspotMuteStopped']]]],
    ['STEER', [
      ['차로 변경', ['LaneChangeNeedTorque', 'LaneChangeDelay', 'LaneChangeBsd', 'LaneLineCheck']],
    ]],
    ['CRUISE', [['정차·재출발', ['StopDistanceCarrot', 'StoppingAccel', 'VEgoStopping', 'AChangeCostStarting']]]],
  ]) {
    demo.click({ action: 'group:' + group });
    const screen = demo.element('screen').innerHTML;
    for (const [title, names] of sections) {
      const section = screen.split(`<h2 class="section-title">${title}</h2>`)[1]?.split('<h2 class="section-title">')[0];
      assert.ok(section, group + ': ' + title);
      assert.deepEqual([...section.matchAll(/data-param="([^"]+)"/g)].map(match => match[1]), names);
    }
  }
  demo.click({ action: 'cat:VEHICLE' });
  demo.click({ action: 'group:VEH_INDICATORS' });
  assert.deepEqual([...demo.element('screen').innerHTML.matchAll(/data-param="([^"]+)"/g)].map(match => match[1]), [
    'AutoBlinkerControl', 'ManualLaneChangeIndicator', 'ManualTurnIndicator', 'ModelDesireIndicator', 'ModelPathIndicator',
    'CanfdBlinkerKick', 'CanfdBlinkerKickMode', 'BlinkerLatchedTurn', 'LaneChangeLeverWait',
  ]);
  for (const title of ['자동 점등', '출력 장치', '레버 동작']) assert.ok(demo.element('screen').innerHTML.includes(`<h2 class="section-title">${title}</h2>`));
  demo.click({ action: 'group:VEH_CANFD' });
  assert.deepEqual([...demo.element('screen').innerHTML.matchAll(/data-param="([^"]+)"/g)].map(match => match[1]), [
    'CanfdHDA2', 'HyundaiCanfdClusterDirectTx', 'CanfdDebug', 'HDPuse', 'CcncClusterDisplay', 'CcncTrafficBackground',
  ]);
  for (const [name, expectedPath] of [
    ['ManualTurnIndicator', ['VEHICLE', 'VEH_INDICATORS', 'INDICATOR_AUTO']],
    ...TESLA_FEATURES.slice(1).map(name => [name, ['DRIVING', 'TESLA', 'TESLA_FEATURES']]),
    ['CanfdBlinkerKick', ['VEHICLE', 'VEH_INDICATORS', 'INDICATOR_OUTPUT']],
  ]) {
    assert.deepEqual(JSON.parse(demo.run(`JSON.stringify(paramPath(${JSON.stringify(name)}).map(x=>x.id))`)), expectedPath);
    demo.click({ action: 'search' });
    const input = demo.element('searchInput');
    input.value = name;
    demo.dispatch('input', input);
    assert.match(demo.element('searchContent').innerHTML, new RegExp(`data-param="${name}"`));
    demo.click({ action: 'detail:' + name });
    assert.match(demo.element('screen').innerHTML, /<span class="risk">주의<\/span>/);
    assert.ok(demo.element('screen').innerHTML.includes(`<p class="setting-descr">${demo.run(`esc(BY_NAME.get(${JSON.stringify(name)}).descr)`)}</p>`), name + ': complete warning/description');
  }
  for (const [name, revisedText] of [
    ['ManualLaneChangeIndicator', "5km/h 이상에서 운전자 조향과 차선 접근을 감지해 깜박이만 켬.\n우측은 차선 밖 도로 가장자리까지 2.5m 이상 필요.\n좌측은 중앙선에서도 켜질 수 있음."],
    ['ManualTurnIndicator', "5~60km/h에서 수동 회전을 감지해 깜박이를 켬.\nATC와 별도로 작동함. 주차장·커브에서 오점등 가능."],
    ['ModelDesireIndicator', "자동 조향 중 모델이 예측한 방향으로 깜박이만 켬.\n턴은 10km/h, 차선변경은 30km/h 이상. 오점등 가능."],
    ['AutoBlinkerControl', "0: 자동 제어 끔(BT 원터치 유지)\n1: 저속 BT 입력·ATC 회전 시 회전 완료까지 점등\n2: 1번 + ATC 차선변경 중 점등\n지원 장치 필요. 순정 레버 우선. CANCEL로 자동 요청 중단."],
    ['AlwaysLateral', "크루즈가 꺼져 있어도 자동 조향을 허용함.\n이 설정을 꺼도 작동 중인 크루즈의 조향은 유지됨.\nTesla는 정차 중에도 조향할 수 있음."],
    ['TeslaAutoTurnSignals', "스토크와 차량 CAN이 있는 Model 3/Y에서 회전 시 자동 점등함.\n운전자 조작 우선. 재부팅 필요. 실차 검증 전 일반 도로 사용 금지."],
    ['ClusterHudScreenMode', "-1: 3D 전체화면\n0: 기본(내비/주행 리포트)\n1: 디버그\n2: 시스템 디버그\n3·4: 디버그 그래프 1·2\n5: 주행 리포트\n6: 외부 내비 전체화면\n7: 주행 화면 + 오른쪽 지도\nP·R에서는 주차·후진 참고 화면을 우선함."],
    ['HyundaiCameraSCC', "0: 끔\n1: 오픈파일럿 종제어\n2: 크루즈 상태 동기화\n3: 순정 크루즈(CAN-FD 종제어 배선)\n차량과 배선에 맞게 선택해야 함."],
  ]) {
    demo.click({ action: 'detail:' + name });
    const card = demo.element('screen').innerHTML;
    assert.ok(card.includes(revisedText), name + ': revised description');
    assert.ok(card.includes(`<p class="setting-descr">${demo.run(`esc(BY_NAME.get(${JSON.stringify(name)}).descr)`)}</p>`), name + ': complete description');
  }
  assert.deepEqual([...demo.element('screen').innerHTML.matchAll(/data-set="HyundaiCameraSCC" data-value="([^"]+)"/g)].map(match => Number(match[1])), [0, 1, 2, 3]);
  demo.click({ set: 'HyundaiCameraSCC', value: '2' });
  assert.match(demo.control(demo.param('HyundaiCameraSCC')), /class="active" data-set="HyundaiCameraSCC" data-value="2"/);
});

test('Weekly default-off toggle controls edit only their own key through production clicks', async () => {
  const demo = loadDemo();
  const defaults = await demo.exported();
  for (const name of WEEKLY_TOGGLES) {
    const p = demo.param(name);
    assert.deepEqual([p.min, p.max, p.default, p.risk], [0, 1, 0, 'high'], name);
    assert.equal(defaults[name], '0');
    assert.doesNotMatch(demo.card(p), /data-(?:mult|choice|step|edit)=/);
    for (const value of ['1', '0']) {
      const control = demo.control(p);
      assert.match(control, new RegExp(`role="switch" aria-checked="${value === '0'}"`));
      const toggle = control.match(/data-set="([^"]+)" data-value="([^"]+)"/);
      assert.deepEqual(toggle.slice(1), [name, value]);
      demo.click({ set: toggle[1], value: toggle[2] });
      assert.deepEqual(await demo.exported(), { ...defaults, [name]: value });
    }
  }
});

test('Weekly toggle imports preserve missing keys, original types, nested values and precision until edited', async () => {
  const demo = loadDemo();
  const text = '{"ManualTurnIndicator":1,"TeslaCanTrafficStop":"True","TeslaManualLaneSignals":false,"TeslaModelDesireSignals":{"nested":[false,null,9007199254740993],"ratio":1.234567890123456789012345},"TeslaModelPathSignals":null,"TeslaAutoSpeedLimit":"yes","CanfdBlinkerKick":2,"VEgoStopping":50.625000000000000000123,"FutureUnknown":{"values":["001",true,null],"exact":9.876543210987654321}}';
  const fixture = JSON.parse(text);
  for (const name of WEEKLY_TOGGLES) {
    await demo.importText(text);
    const [category, group] = JSON.parse(demo.run(`JSON.stringify(paramPath(${JSON.stringify(name)}).map(x=>x.id))`));
    demo.click({ action: 'cat:' + category });
    assert.ok(demo.element('screen').innerHTML.includes(`data-action="group:${group}"`));
    demo.click({ action: 'group:' + group });
    assert.ok(demo.element('screen').innerHTML.includes(`data-param="${name}"`));
    demo.click({ action: 'detail:' + name });
    assert.deepEqual(await demo.exported(), fixture, name + ': display leaves every raw value intact');
    assert.equal(demo.run('state.dirty.size'), 0);
    const toggle = demo.control(demo.param(name)).match(/data-set="([^"]+)" data-value="([^"]+)"/);
    demo.click({ set: toggle[1], value: toggle[2] });
    assert.deepEqual(await demo.exported(), { ...fixture, [name]: toggle[2] }, name + ': only explicit edit changes the key');
    const exported = await demo.exportedText();
    assert.match(exported, /"VEgoStopping"\s*:\s*50\.625000000000000000123\b/);
    assert.match(exported, /"exact"\s*:\s*9\.876543210987654321\b/);
    if (name !== 'TeslaModelDesireSignals') {
      assert.match(exported, /9007199254740993\b/);
      assert.match(exported, /1\.234567890123456789012345\b/);
    }
  }
  await demo.importJson({ FutureUnknown: { untouched: [false, null] } });
  for (const name of WEEKLY_TOGGLES) {
    demo.click({ action: 'detail:' + name });
    assert.match(demo.element('screen').innerHTML, /data-missing/);
  }
  assert.deepEqual(await demo.exported(), { FutureUnknown: { untouched: [false, null] } }, 'viewing missing default-off toggles never inserts them');
});

test('Removed settings stay out of menus while their imported raw values survive edit and reload', async () => {
  const session = new Map(), demo = loadDemo({ session, startup: true });
  const before = `{
  "CarrotWebMode": "0",
  "TeslaAutoSpeedLimit": "yes",
  "CanfdBlinkerKick": -1,
  "CanfdBlinkerKickMode": 1.0,
  "CanfdBlinkerKickModelMode": " 02 ",
  "CanfdBlinkerControl": "True",
  "CanfdBlinkerTest": 1.000000000000000000001,
  "CcncClusterDisplay": false,
  "StopGoLongAssist": 2.5,
  "FutureUnknown": {"exact":9007199254740993, "values":[true, null]}
}\n`;
  await demo.importText(before);
  demo.click({ action: 'cat:VEHICLE' });
  demo.click({ action: 'group:VEH_CANFD' });
  assert.match(demo.card(demo.param('CcncTrafficBackground')), /data-missing/);
  assert.deepEqual(await demo.exported(), JSON.parse(before));
  demo.click({ action: 'group:VEH_INDICATORS' });
  assert.match(demo.control(demo.param('CanfdBlinkerKickMode')), /data-choice="CanfdBlinkerKickMode"[^>]*>피기백 허용<\/button>/);
  demo.click({choice:'CanfdBlinkerKickMode'});
  assert.deepEqual([...demo.element('choiceBody').innerHTML.matchAll(/data-choice-value="([^"]+)"/g)].map(m=>Number(m[1])),[0,1]);
  assert.match(demo.element('choiceBody').innerHTML,/class="active" data-choice-value="1">피기백 허용/);
  demo.click({choiceValue:'1'});
  assert.match(demo.control(demo.param('CcncClusterDisplay')), /aria-checked="false"[^>]*data-value="1"/);
  for (const name of ['CanfdBlinkerKickModelMode', 'StopGoLongAssist', 'CanfdBlinkerControl', 'CanfdBlinkerTest']) {
    assert.equal(demo.param(name), undefined);
    demo.click({ action: 'search' });
    demo.element('searchInput').value = name;
    demo.dispatch('input', demo.element('searchInput'));
    assert.ok(!demo.element('searchContent').innerHTML.includes(`data-param="${name}"`));
  }
  assert.equal(await demo.exportedText(), before, 'viewing menus and searching removed keys preserves the complete export');
  demo.click({choice:'CanfdBlinkerKickMode'});
  demo.click({choiceValue:'0'});
  demo.click({ action: 'cat:DRIVING' });
  demo.click({ action: 'group:CRUISE' });
  assert.ok(!demo.element('screen').innerHTML.includes('data-param="StopGoLongAssist"'));
  const after = before.replace('"CanfdBlinkerKickMode": 1.0', '"CanfdBlinkerKickMode": "0"');
  assert.equal(await demo.exportedText(), after);
  assert.equal(await loadDemo({ session, startup: true }).exportedText(), after);
});

test('ATC distance is a 0–2000 numeric row and x1 preserves the official stored value', () => {
  const demo = loadLegacy(), p = demo.param('AutoTurnControlRightLaneChange');
  assert.deepEqual([p.min, p.max, p.default, p.unit, p.control], [0, 2000, 0, 50, 'slider']);
  assert.match(demo.card(p), /data-mult="AutoTurnControlRightLaneChange">x1/);
  demo.press(p, 1);
  // common/atc_params.py maps this stored legacy ON value to 250 metres at runtime.
  assert.equal(demo.run('state.backup.AutoTurnControlRightLaneChange'), '1');
  demo.click({ default: p.name });
  demo.selectStep(p, 50);
  demo.press(p, 1);
  assert.equal(demo.run('state.backup.AutoTurnControlRightLaneChange'), '50');
  demo.direct(p, 901);
  assert.equal(demo.run('state.backup.AutoTurnControlRightLaneChange'), '901');
  demo.direct(p, 2501);
  assert.equal(demo.run('state.backup.AutoTurnControlRightLaneChange'), '2000');
});

test('Numeric steps start at typed restore values; invalid restores retain raw data for explicit repair', async () => {
  const demo = loadDemo(), p = demo.param('VEgoStopping');
  for (const [raw, up, down] of [
    [51.625, 53, 51], ['50.625', 52, 50], ['50.5', 51, 49], [9, 10, 10], ['101', 100, 100],
    ['legacy', null, null], [null, null, null], [{ unsupported: true }, null, null],
  ]) {
    const fixture = { CarrotWebMode: '0', [p.name]: raw, FutureUnknown: { exact: 0.123456789012345, list: [false, null] } };
    for (const [sign, expected] of [[1, up], [-1, down]]) {
      await demo.importJson(fixture);
      assert.deepEqual(await demo.exported(), fixture, 'rendering retains the original JSON value');
      demo.press(p, sign);
      if (expected === null) {
        // Source restore rejects the value; offline mode cannot infer the device's prior value.
        assert.deepEqual(await demo.exported(), fixture, 'invalid restore never silently steps from a default');
        assert.match(demo.card(p), /해석|변환|복원|형식|유효/);
        demo.direct(p, 55);
        assert.deepEqual(await demo.exported(), { ...fixture, [p.name]: '55' });
      } else assert.deepEqual(await demo.exported(), { ...fixture, [p.name]: String(expected) }, JSON.stringify(raw));
    }
  }
});

test('Unchanged stored values keep original types; explicit missing-key edits and changed resets are deliberate', async () => {
  const demo = loadDemo(), p = demo.param('VEgoStopping');
  const fixture = { CarrotWebMode: '0', VEgoStopping: 50, ClusterHudScreenMode: 0, CanfdHDA2: true, VehicleNaviSchoolZoneControl: 'True' };
  await demo.importJson(fixture);
  demo.direct(p, ' 50.1 ');
  demo.click({ default: p.name });
  demo.click({ choice: 'ClusterHudScreenMode' });
  demo.click({ choiceValue: '0' });
  demo.click({ edit: 'StopDistanceCarrot' });
  demo.dispatch('click', demo.element('choiceCancel'), {}, 'choiceCancel');
  assert.deepEqual(await demo.exported(), fixture, 'viewing and canceling a missing default does not add it');
  demo.direct(demo.param('StopDistanceCarrot'), 600);
  demo.click({ default: 'StopDistanceCarrot' });
  demo.click({ set: 'CanfdHDA2', value: '1' });
  demo.click({ set: 'VehicleNaviSchoolZoneControl', value: '1' });
  const explicit = { ...fixture, StopDistanceCarrot: '600' };
  assert.deepEqual(await demo.exported(), explicit, 'applying a missing setting writes the requested default');
  assert.equal(demo.run('state.dirty.size'), 1);
  assert.equal(demo.confirmations.length, 0);
  demo.direct(p, 51.6);
  demo.confirmAnswer(false);
  demo.click({ default: p.name });
  assert.deepEqual(await demo.exported(), { ...explicit, VEgoStopping: '52' });
  assert.equal(demo.confirmations.length, 1);
  demo.confirmAnswer(true);
  demo.click({ default: p.name });
  assert.deepEqual(await demo.exported(), { ...explicit, VEgoStopping: '50' });
  assert.equal(demo.confirmations.length, 2);
  demo.click({ set: 'CanfdHDA2', value: '0' });
  demo.click({ set: 'VehicleNaviSchoolZoneControl', value: '0' });
  assert.deepEqual(await demo.exported(), { ...explicit, VEgoStopping: '50', CanfdHDA2: '0', VehicleNaviSchoolZoneControl: '0' });
});

test('Untouched numeric tokens retain precision through import, display and export', async () => {
  const storage = new Map(), session = new Map();
  const demo = loadDemo({ storage, session, hosted: true }), p = demo.param('VEgoStopping');
  const precision = '50.625000000000000000123';
  const future = '{"count":9007199254740993,"array":[false,1.234567890123456789012345,null]}';
  await demo.importText(`{"CarrotWebMode":"0","VEgoStopping":${precision},"FutureUnknown":${future}}`);
  demo.selectStep(p, 5);
  demo.click({ edit: p.name });
  demo.run('closeChoice()');
  const original = await demo.exportedText();
  assert.match(original, new RegExp(`"VEgoStopping"\\s*:\\s*${precision.replace('.', '\\.')}\\s*,`));
  assert.match(original, /"count"\s*:\s*9007199254740993\b/);
  assert.match(original, /\b1\.234567890123456789012345\b/);
  demo.press(p, 1);
  const edited = await demo.exportedText();
  assert.equal(JSON.parse(edited).VEgoStopping, '56');
  assert.match(edited, /"count"\s*:\s*9007199254740993\b/);
  assert.match(edited, /\b1\.234567890123456789012345\b/);
  assert.deepEqual(Object.keys(JSON.parse(edited)), ['CarrotWebMode', 'VEgoStopping', 'FutureUnknown']);
  demo.run('storePendingUpdate(DEMO_VERSION)');
  const reopened = loadDemo({ storage, session, hosted: true });
  reopened.run('restorePendingUpdate()');
  assert.equal(await reopened.exportedText(), edited);
  assert.equal(reopened.run('sessionStorage.getItem(UPDATE_BACKUP_KEY)'), null);
});

// web/src/ui/components/commit_gesture.js defines the timing and 10px movement tolerance.
test('Legacy web: Numeric pointer gestures commit on release or repeat at 900/160 ms without an extra click', () => {
  const demo = loadLegacy();
  const target = demo.button({ step: 'StopDistanceCarrot', delta: '1' });
  const pointer = (type, options = {}) => demo.dispatch(type, target, { pointerId: 1, button: 0, clientX: 10, clientY: 10, ...options });
  const echo = () => demo.dispatch('click', target, { detail: 1 });
  const value = () => demo.run('state.backup.StopDistanceCarrot');
  assert.ok(!pointer('pointerdown').defaultPrevented, 'pointerdown leaves browser scrolling available');
  demo.advance(100);
  assert.equal(value(), '600');
  pointer('pointerup');
  assert.equal(value(), '601');
  echo();
  assert.equal(value(), '601');
  pointer('pointerdown');
  demo.advance(899);
  assert.equal(value(), '601');
  demo.advance(1);
  assert.equal(value(), '602');
  demo.advance(159);
  assert.equal(value(), '602');
  demo.advance(1);
  assert.equal(value(), '603');
  demo.advance(160);
  assert.equal(value(), '604');
  pointer('pointerup');
  echo();
  demo.advance(500);
  assert.equal(value(), '604');
  for (const [type, options] of [['pointercancel', {}], ['pointermove', { clientY: 21 }]]) {
    pointer('pointerdown');
    demo.advance(100);
    pointer(type, options);
    pointer('pointerup');
    echo();
    demo.advance(1000);
    assert.equal(value(), '604', type);
  }
  demo.dispatch('click', target, { detail: 0 });
  assert.equal(value(), '605', 'keyboard activation remains available');
});

test('Legacy web: Multiplier preferences survive a reload per row and fail open when storage is blocked', async () => {
  const storage = new Map();
  const original = loadLegacy({ storage }), p = original.param('StopDistanceCarrot');
  const before = await original.exported();
  original.selectStep(p, 50);
  assert.deepEqual(await original.exported(), before);
  assert.equal(original.run('state.dirty.size'), 0);
  const reopened = loadLegacy({ storage });
  assert.match(reopened.card(p), /data-mult="StopDistanceCarrot">x50/);
  assert.match(reopened.card(reopened.param('VEgoStopping')), /data-mult="VEgoStopping">x1/);
  reopened.press(p, 1);
  assert.equal(reopened.run('state.backup.StopDistanceCarrot'), '650');
  const blocked = loadLegacy({ storageBlocked: true });
  blocked.selectStep(p, 5);
  blocked.press(p, 1);
  assert.equal(blocked.run('state.backup.StopDistanceCarrot'), '605');
});

test('Gap levels adapt to vehicle capability while imported and missing values stay intact', async () => {
  const demo = loadDemo(), p = demo.param('CruiseGapLevels');
  for (const [fixture, max] of [[{}, 3], [{ LongitudinalPersonalityMax: '3' }, 3],
    [{ LongitudinalPersonalityMax: '4' }, 4], [{ LongitudinalPersonalityMax: 4 }, 4],
    [{ LongitudinalPersonalityMax: 'invalid', CruiseGapLevels: 4, TFollowGap4: 175 }, 3]]) {
    fixture.CarrotWebMode = '0';
    await demo.importJson(fixture);
    demo.click({ choice: p.name });
    const choices = [...demo.element('choiceBody').innerHTML.matchAll(/data-choice-value="([^"]+)"/g)].map(match => Number(match[1]));
    assert.deepEqual(choices, max === 4 ? [2, 3, 4] : [2, 3]);
    assert.deepEqual(await demo.exported(), fixture);
    demo.click({ choiceValue: '2' });
    assert.deepEqual(await demo.exported(), { ...fixture, CruiseGapLevels: '2' });
    demo.click({ default: p.name });
    assert.deepEqual(await demo.exported(), { ...fixture, CruiseGapLevels: String(max) });
  }
  assert.equal((await loadDemo().exported()).CruiseGapLevels, '3');
});

test('Hyundai, Kia, Genesis, Toyota and Lexus hide the three brand-restricted settings', async () => {
  const demo = loadDemo();
  const names = ['LongTuningKpV', 'LongTuningKf', 'LongTuningKiV'];
  for (const [car, hidden] of [
    [{ CarName: 'HYUNDAI TEST FINGERPRINT' }, true], [{ CarName: 'KIA TEST FINGERPRINT' }, true],
    [{ CarName: 'GENESIS TEST FINGERPRINT' }, true], [{ CarSelected3: 'Toyota RAV4 2023-25' }, true],
    [{ CarSelected3: 'Lexus RX 2020-22' }, true], [{ CarName: 'Toyota RAV4 2023-25' }, true],
    [{ CarSelected3: 'Kia Ray EV', CommaPedalEnabled: '1' }, true],
    [{ CarName: 'TOYOTA UNKNOWN FINGERPRINT' }, false], [{ CarSelected3: 'Ford Escape 2020-22' }, false], [{}, false],
  ]) {
    const fixture = { ...car, LongTuningKpV: 199, LongTuningKiV: '017', FutureUnknown: 0.123456789012345 };
    await demo.importJson(fixture);
    for (const name of names) {
      demo.element('searchInput').value = name;
      demo.dispatch('input', demo.element('searchInput'));
      assert.equal(demo.element('searchContent').innerHTML.includes(`data-param="${name}"`), !hidden, `${name}: ${JSON.stringify(car)}`);
    }
    assert.deepEqual(await demo.exported(), fixture);
  }
});

test('Cycling and opening a dialog preserve imported keys/types; only explicit edits change exports', async () => {
  const demo = loadDemo();
  const backup = { CarrotWebMode: '0',
    StopDistanceCarrot: 600, CruiseEcoControl: '2', CarrotYouTubeLive: 'True',
    CarrotYouTubeQuality: { nested: [false, 6, null] }, CarrotYouTubeTimestamp: 12,
    FutureUnknown: ['untouched'], UntouchedBoolean: true, UntouchedNull: null,
  };
  await demo.importJson(backup);
  const p = demo.param('StopDistanceCarrot');
  demo.selectStep(p, 5);
  demo.run('openChoice("StopDistanceCarrot")');
  assert.deepEqual(await demo.exported(), backup);
  demo.press(p, 1);
  assert.deepEqual(await demo.exported(), { ...backup, StopDistanceCarrot: '605' });
  demo.click({ default: 'StopDistanceCarrot' });
  assert.deepEqual(await demo.exported(), { ...backup, StopDistanceCarrot: '600' });
});

test('Search input remains mounted while filtering and existing choice/toggle edits still work', () => {
  const demo = loadDemo(), input = demo.element('searchInput'), screen = demo.element('screen');
  screen.innerHTML = 'mounted-search-input';
  demo.run("state.stage='search'");
  for (const value of ['ㅈ', '주', '주ㅎ', '주행', '주행']) {
    input.value = value;
    demo.dispatch('input', input);
    assert.strictEqual(demo.element('searchInput'), input);
    assert.equal(input.value, value);
    assert.equal(screen.innerHTML, 'mounted-search-input');
  }
  demo.click({ set: 'OnnxBsdEnabled', value: '1' });
  assert.equal(demo.run('state.backup.OnnxBsdEnabled'), '1');
  demo.run('openChoice("ShowModelView")');
  demo.click({ choiceValue: '3' });
  assert.equal(demo.run('state.backup.ShowModelView'), '3');
});

function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

function beginImport(demo, name = 'pending.json') {
  const read = deferred();
  return { ...read, done: demo.chooseFile({ name, text: () => read.promise }) };
}

function backupStatus(demo) {
  return demo.element('backupStatus').innerHTML + demo.run('renderTools()');
}

const LEGACY_UPDATE_KEY = 'webcarrot-offline-demo:pending-update-backup';
const TAB_DRAFT_KEY = 'webcarrot-offline-demo:backup-draft:v1';
const LEGACY_TARGET = 'v1.0.18';
const TAB_BACKUP_JSON = '{"StopDistanceCarrot":"700","TabOnly":{"keep":9007199254740993}}';
const TAB_EXPORTED_JSON = '{\n  "StopDistanceCarrot": "700",\n  "TabOnly": {"keep":9007199254740993}\n}\n';
const LEGACY_BACKUP_JSON = '{ "StopDistanceCarrot": 800, "VEgoStopping": 50.625000000000000000123, "FutureUnknown": { "integer": 9007199254740993, "nested": [false, 1.234567890123456789012345, null, " 001 "] }, "Text": "  spaced  ", "__proto__": {"kept":true} }';
const LEGACY_EXPORTED_JSON = '{\n  "StopDistanceCarrot": 800,\n  "VEgoStopping": 50.625000000000000000123,\n  "FutureUnknown": { "integer": 9007199254740993, "nested": [false, 1.234567890123456789012345, null, " 001 "] },\n  "Text": "  spaced  ",\n  "__proto__": {"kept":true}\n}\n';

function legacyUpdateFixture({ cleared = false, draft = true, target = LEGACY_TARGET } = {}) {
  const draftRaw = draft && !cleared ? JSON.stringify({
    format: 1, id: 'existing-tab-A', revision: 3, sourceName: 'tab A.json', imported: true,
    sourceRecognized: 1, dirty: ['StopDistanceCarrot'], json: TAB_BACKUP_JSON,
  }) : null;
  const legacyRaw = `{ "target": ${JSON.stringify(target)}, "backup": ${LEGACY_BACKUP_JSON} }`;
  const session = new Map(draftRaw === null ? [] : [[TAB_DRAFT_KEY, draftRaw]]);
  if (cleared) session.set(LEGACY_UPDATE_KEY, '{"format":1,"cleared":true}');
  return { session, storage: new Map([[LEGACY_UPDATE_KEY, legacyRaw]]), legacyRaw, draftRaw };
}

function assertLegacyChoice(demo) {
  assert.equal(demo.run('state.recoveryBlocked'), true, 'neither backup is selected implicitly');
  assert.match(demo.element('backupStatus').innerHTML, /data-action="useLegacyUpdate"/);
  assert.match(demo.element('backupStatus').innerHTML, /data-action="keepTabBackup"/);
  demo.click({ action: 'export' });
  assert.equal(demo.downloads.length, 0, 'an unresolved choice never exports a default or stale backup');
}

test('Legacy update entry with an existing tab draft requires an explicit backup choice', () => {
  const fixture = legacyUpdateFixture();
  const demo = loadDemo({ ...fixture, hosted: true, search: `?version=${LEGACY_TARGET}&keep=1#settings`, startup: true });
  assertLegacyChoice(demo);
  assert.equal(fixture.session.get(TAB_DRAFT_KEY), fixture.draftRaw, 'conflict detection preserves the complete tab draft');
  const { id, ...choice } = JSON.parse(fixture.session.get(LEGACY_UPDATE_KEY));
  assert.equal(typeof id, 'string');
  assert.ok(id.length > 0, 'the durable conflict has an identity for recovery after cleanup failure');
  assert.deepEqual(choice, { format: 2, kind: 'legacy-choice', target: LEGACY_TARGET, legacyRaw: fixture.legacyRaw, draftRaw: fixture.draftRaw });
  assert.equal(demo.location.searchParams.has('version'), false, 'a durable choice consumes the update entry marker');
  assert.equal(demo.location.searchParams.get('keep'), '1');
  assert.equal(demo.location.hash, '#settings');
  demo.click({ set: 'StopDistanceCarrot', value: '999' });
  demo.click({ default: 'StopDistanceCarrot' });
  assert.equal(fixture.session.get(TAB_DRAFT_KEY), fixture.draftRaw, 'blocked settings actions cannot modify either candidate');
});

test('Legacy update entry also requires a choice after this tab explicitly started a new demo', () => {
  const fixture = legacyUpdateFixture({ cleared: true });
  const demo = loadDemo({ ...fixture, hosted: true, search: `?version=${LEGACY_TARGET}`, startup: true });
  assertLegacyChoice(demo);
  assert.equal(JSON.parse(fixture.session.get(LEGACY_UPDATE_KEY)).draftRaw, null);
  assert.equal(fixture.session.has(TAB_DRAFT_KEY), false, 'default previews are never persisted over the legacy candidate');
});

test('Legacy update selection preserves original raw tokens, nested whitespace and unsupported keys', async () => {
  const fixture = legacyUpdateFixture();
  const demo = loadDemo({ ...fixture, hosted: true, search: `?version=${LEGACY_TARGET}`, startup: true });
  assertLegacyChoice(demo);
  demo.click({ action: 'useLegacyUpdate' });
  assert.equal(demo.run('state.recoveryBlocked'), false);
  assert.equal(await demo.exportedText(), LEGACY_EXPORTED_JSON);
  const pending = fixture.session.get(LEGACY_UPDATE_KEY);
  assert.ok(pending === undefined || JSON.parse(pending).format === 1 && JSON.parse(pending).cleared === true, 'the saved choice is cleared after the selected draft is saved');
  assert.equal(await loadDemo({ ...fixture, hosted: true, startup: true }).exportedText(), LEGACY_EXPORTED_JSON);
});

test('Legacy update keep-tab selection preserves the complete existing draft and the explicit new-demo choice', async () => {
  for (const cleared of [false, true]) {
    const fixture = legacyUpdateFixture({ cleared });
    const demo = loadDemo({ ...fixture, hosted: true, search: `?version=${LEGACY_TARGET}`, startup: true });
    assertLegacyChoice(demo);
    demo.click({ action: 'keepTabBackup' });
    assert.equal(demo.run('state.recoveryBlocked'), false);
    const text = await demo.exportedText();
    if (cleared) {
      assert.equal(Object.keys(JSON.parse(text)).length, DEFAULT_FILE_KEY_COUNT);
      assert.equal(Object.hasOwn(JSON.parse(text), 'FutureUnknown'), false);
    } else {
      const { resolvedUpdate, ...saved } = JSON.parse(fixture.session.get(TAB_DRAFT_KEY)), original = JSON.parse(fixture.draftRaw);
      assert.deepEqual({ ...saved, json: original.json }, original, 'dataset identity, revision, source and dirty keys stay intact');
      assert.equal(text, TAB_EXPORTED_JSON, 'original value tokens and nested formatting survive the choice');
    }
    assert.equal(await loadDemo({ ...fixture, hosted: true, startup: true }).exportedText(), text);
  }
});

test('Legacy update unresolved selection survives refresh and shared-candidate replacement without crossing tabs', async () => {
  const fixture = legacyUpdateFixture();
  const one = loadDemo({ ...fixture, hosted: true, search: `?version=${LEGACY_TARGET}`, startup: true });
  assertLegacyChoice(one);
  const snapshot = fixture.session.get(LEGACY_UPDATE_KEY);
  const replacement = '{"target":"v1.0.18","backup":{"StopDistanceCarrot":"950","OtherTab":true}}';
  fixture.storage.set(LEGACY_UPDATE_KEY, replacement);
  one.dispatch('pagehide', null, {}, 'window');
  assert.equal(fixture.session.get(LEGACY_UPDATE_KEY), snapshot);
  assert.equal(fixture.session.get(TAB_DRAFT_KEY), fixture.draftRaw);
  const twoSession = new Map();
  const two = loadDemo({ storage: fixture.storage, session: twoSession, hosted: true, search: `?version=${LEGACY_TARGET}`, startup: true });
  assert.deepEqual(await two.exported(), { StopDistanceCarrot: '950', OtherTab: true });
  fixture.storage.set(LEGACY_UPDATE_KEY, replacement);
  const refreshed = loadDemo({ ...fixture, hosted: true, href: one.location.href, startup: true });
  assertLegacyChoice(refreshed);
  assert.equal(fixture.session.get(LEGACY_UPDATE_KEY), snapshot, 'refresh retains the original per-tab snapshot');
  refreshed.click({ action: 'useLegacyUpdate' });
  assert.equal(await refreshed.exportedText(), LEGACY_EXPORTED_JSON);
  assert.equal(fixture.storage.get(LEGACY_UPDATE_KEY), replacement, 'resolving the older snapshot never removes a changed shared handoff');
  assert.deepEqual(await two.exported(), { StopDistanceCarrot: '950', OtherTab: true });
});

test('Legacy update records cannot overwrite current drafts on ordinary or mismatched-version reloads', async () => {
  for (const search of ['', '?version=v1.0.17', '?version=not-a-version']) {
    const fixture = legacyUpdateFixture();
    const demo = loadDemo({ ...fixture, hosted: true, search, startup: true });
    assert.equal(demo.run('state.recoveryBlocked'), false, search);
    assert.deepEqual(await demo.exported(), JSON.parse(TAB_BACKUP_JSON));
    assert.equal(fixture.storage.get(LEGACY_UPDATE_KEY), fixture.legacyRaw);
    assert.equal(fixture.session.get(TAB_DRAFT_KEY), fixture.draftRaw);
  }
  const fixture = legacyUpdateFixture({ target: 'v1.0.17' });
  fixture.storage.set(LEGACY_UPDATE_KEY, '{"target":"v1.0.17","backup":[]}');
  const demo = loadDemo({ ...fixture, hosted: true, search: `?version=${LEGACY_TARGET}`, startup: true });
  assert.equal(demo.run('state.recoveryBlocked'), false, 'a nonmatching handoff is ignored before validating its backup');
  assert.equal(await demo.exportedText(), TAB_EXPORTED_JSON);
});

test('Legacy update entry without a competing tab backup restores automatically', async () => {
  const fixture = legacyUpdateFixture({ draft: false });
  const demo = loadDemo({ ...fixture, hosted: true, search: `?version=${LEGACY_TARGET}`, startup: true });
  assert.equal(demo.run('state.recoveryBlocked'), false);
  assert.equal(await demo.exportedText(), LEGACY_EXPORTED_JSON);
  assert.ok(fixture.session.has(TAB_DRAFT_KEY));
  assert.equal(demo.location.searchParams.has('version'), false);
  assert.equal(await loadDemo({ ...fixture, hosted: true, startup: true }).exportedText(), LEGACY_EXPORTED_JSON);
});

test('Legacy update unresolved choices can be replaced explicitly by a JSON import or a new demo', async () => {
  for (const replacement of ['import', 'new']) {
    const fixture = legacyUpdateFixture();
    const demo = loadDemo({ ...fixture, hosted: true, search: `?version=${LEGACY_TARGET}`, startup: true });
    assertLegacyChoice(demo);
    if (replacement === 'import') await demo.importText('{"StopDistanceCarrot":"720","Recovered":9007199254740993}', 'chosen.json');
    else demo.click({ action: 'new' });
    const text = await demo.exportedText();
    assert.equal(demo.run('state.recoveryBlocked'), false);
    if (replacement === 'import') assert.match(text, /"Recovered": 9007199254740993/);
    else assert.equal(Object.keys(JSON.parse(text)).length, DEFAULT_FILE_KEY_COUNT);
    const refreshed = loadDemo({ ...fixture, hosted: true, href: demo.location.href, startup: true });
    assert.equal(await refreshed.exportedText(), text, replacement + ': deliberate replacement is not followed by an old choice');
  }
});

test('Legacy update snapshot storage failures retain both originals and the update URL while blocking defaults', async () => {
  const fixture = legacyUpdateFixture(), sessionFailure = { write: true };
  const demo = loadDemo({ ...fixture, sessionFailure, hosted: true, search: `?version=${LEGACY_TARGET}`, startup: true });
  assert.equal(demo.run('state.recoveryBlocked'), true);
  demo.click({ action: 'export' });
  demo.click({ set: 'StopDistanceCarrot', value: '999' });
  assert.equal(demo.downloads.length, 0);
  assert.equal(fixture.session.get(TAB_DRAFT_KEY), fixture.draftRaw);
  assert.equal(fixture.storage.get(LEGACY_UPDATE_KEY), fixture.legacyRaw);
  assert.equal(demo.location.searchParams.get('version'), LEGACY_TARGET, 'the URL is consumed only after the choice is durable');
  assert.match(backupStatus(demo), /저장|보관|실패|못/);
  sessionFailure.write = false;
  const recovered = loadDemo({ ...fixture, hosted: true, href: demo.location.href, startup: true });
  assertLegacyChoice(recovered);
  recovered.click({ action: 'useLegacyUpdate' });
  assert.equal(await recovered.exportedText(), LEGACY_EXPORTED_JSON);
});

test('Legacy update selection keeps its durable snapshot when saving the chosen draft fails', async () => {
  const fixture = legacyUpdateFixture(), sessionFailure = {};
  const demo = loadDemo({ ...fixture, sessionFailure, hosted: true, search: `?version=${LEGACY_TARGET}`, startup: true });
  assertLegacyChoice(demo);
  const snapshot = fixture.session.get(LEGACY_UPDATE_KEY);
  sessionFailure.write = true;
  demo.click({ action: 'useLegacyUpdate' });
  assert.equal(demo.run('state.recoveryBlocked'), true, 'failed selection remains unresolved');
  demo.click({ action: 'export' });
  assert.equal(demo.downloads.length, 0);
  assert.equal(fixture.session.get(LEGACY_UPDATE_KEY), snapshot);
  assert.equal(fixture.session.get(TAB_DRAFT_KEY), fixture.draftRaw);
  sessionFailure.write = false;
  const refreshed = loadDemo({ ...fixture, hosted: true, href: demo.location.href, startup: true });
  assertLegacyChoice(refreshed);
  refreshed.click({ action: 'useLegacyUpdate' });
  assert.equal(await refreshed.exportedText(), LEGACY_EXPORTED_JSON);
});

test('Legacy update conflicts retain a native session handoff through explicit keep-tab selection', async () => {
  const storage = new Map(), session = new Map();
  const original = loadDemo({ storage, session, hosted: true, startup: true });
  await original.importText(TAB_BACKUP_JSON, 'native.json');
  const text = await original.exportedText();
  original.run('storePendingUpdate("v1.0.18")');
  storage.set(LEGACY_UPDATE_KEY, legacyUpdateFixture().legacyRaw);
  const reopened = loadDemo({ storage, session, hosted: true, search: `?version=${LEGACY_TARGET}`, startup: true });
  assertLegacyChoice(reopened);
  reopened.click({ action: 'keepTabBackup' });
  assert.equal(reopened.run('state.recoveryBlocked'), false);
  assert.equal(await reopened.exportedText(), text);
  assert.doesNotMatch(reopened.element('backupStatus').innerHTML, /data-action="useLegacyUpdate"/);
});

test('Legacy update imports remain resolved when only snapshot-cleanup writes fail', async () => {
  const fixture = legacyUpdateFixture(), sessionFailure = {};
  const demo = loadDemo({ ...fixture, sessionFailure, hosted: true, search: `?version=${LEGACY_TARGET}`, startup: true });
  assertLegacyChoice(demo);
  const snapshot = fixture.session.get(LEGACY_UPDATE_KEY);
  sessionFailure.writeKeys = [LEGACY_UPDATE_KEY];
  await demo.importText('{"StopDistanceCarrot":"720","ExplicitReplacement":9007199254740993}', 'chosen C.json');
  const text = await demo.exportedText();
  assert.match(text, /"ExplicitReplacement": 9007199254740993/);
  assert.equal(fixture.session.get(LEGACY_UPDATE_KEY), snapshot, 'the simulated cleanup write failed');
  const draft = JSON.parse(fixture.session.get(TAB_DRAFT_KEY));
  assert.equal(draft.resolvedUpdate, JSON.parse(snapshot).id, 'the saved replacement records which conflict it resolved');
  const refreshed = loadDemo({ ...fixture, hosted: true, href: demo.location.href, startup: true });
  assert.equal(refreshed.run('state.recoveryBlocked'), false);
  assert.equal(await refreshed.exportedText(), text, 'a cleanup failure cannot let the old A/B choice hide imported C');
});

test('Legacy update markers are consumed after a native handoff so later shared writes cannot reopen a conflict', async () => {
  const storage = new Map(), session = new Map();
  const original = loadDemo({ storage, session, hosted: true, startup: true });
  await original.importText(TAB_BACKUP_JSON, 'native.json');
  const text = await original.exportedText();
  original.run('storePendingUpdate("v1.0.18")');
  const reopened = loadDemo({ storage, session, hosted: true, search: `?version=${LEGACY_TARGET}&keep=native#settings`, startup: true });
  assert.equal(reopened.run('state.recoveryBlocked'), false);
  assert.equal(await reopened.exportedText(), text);
  assert.equal(reopened.location.searchParams.has('version'), false, 'successful native initialization consumes the update entry marker');
  assert.equal(reopened.location.searchParams.get('keep'), 'native');
  assert.equal(reopened.location.hash, '#settings');
  const legacyRaw = legacyUpdateFixture().legacyRaw;
  storage.set(LEGACY_UPDATE_KEY, legacyRaw);
  const refreshed = loadDemo({ storage, session, hosted: true, href: reopened.location.href, startup: true });
  assert.equal(refreshed.run('state.recoveryBlocked'), false);
  assert.equal(await refreshed.exportedText(), text);
  assert.equal(storage.get(LEGACY_UPDATE_KEY), legacyRaw, 'an ordinary reload leaves a later shared handoff untouched');
});

test('Legacy update corrupt choice snapshots can be replaced by an import that remains selected after refresh', async () => {
  for (const search of ['', `?version=${LEGACY_TARGET}`]) {
    const fixture = legacyUpdateFixture();
    fixture.session.set(LEGACY_UPDATE_KEY, JSON.stringify({
      format: 2, kind: 'legacy-choice', id: 'corrupt-choice', target: LEGACY_TARGET,
      legacyRaw: '{broken', draftRaw: fixture.draftRaw,
    }));
    const demo = loadDemo({ ...fixture, hosted: true, search, startup: true });
    assert.equal(demo.run('state.recoveryBlocked'), true);
    demo.click({ action: 'export' });
    assert.equal(demo.downloads.length, 0);
    await demo.importText('{"StopDistanceCarrot":"730","ReplacementC":9007199254740993}', 'chosen C.json');
    const text = await demo.exportedText();
    assert.match(text, /"ReplacementC": 9007199254740993/);
    assert.equal(demo.run('state.recoveryBlocked'), false);
    const refreshed = loadDemo({ ...fixture, hosted: true, href: demo.location.href, startup: true });
    assert.equal(refreshed.run('state.recoveryBlocked'), false, 'a deliberate import replaces the corrupt choice even on an update landing');
    assert.equal(await refreshed.exportedText(), text);
  }
});

test('Legacy update fresh landings offer the newest candidate while preserving earlier unselected backups', async () => {
  const fixture = legacyUpdateFixture();
  const first = loadDemo({ ...fixture, hosted: true, search: `?version=${LEGACY_TARGET}`, startup: true });
  assertLegacyChoice(first);
  const originalChoice = JSON.parse(fixture.session.get(LEGACY_UPDATE_KEY));
  const newestRaw = '{"target":"v1.0.18","backup":{"StopDistanceCarrot":"940","NewestC":9007199254740993}}';
  fixture.storage.set(LEGACY_UPDATE_KEY, newestRaw);
  const fresh = loadDemo({ ...fixture, hosted: true, search: `?version=${LEGACY_TARGET}&keep=retry#settings`, startup: true });
  assertLegacyChoice(fresh);
  assert.match(fresh.element('backupStatus').innerHTML, /data-action="previousLegacyUpdate:0"/);
  const choice = JSON.parse(fixture.session.get(LEGACY_UPDATE_KEY));
  assert.notEqual(choice.id, originalChoice.id, 'a fresh update entry has its own recovery identity');
  assert.equal(choice.legacyRaw, newestRaw);
  assert.equal(choice.draftRaw, fixture.draftRaw);
  assert.deepEqual(choice.previousLegacyRaws, [fixture.legacyRaw]);
  assert.equal(fresh.location.searchParams.has('version'), false);
  assert.equal(fresh.location.searchParams.get('keep'), 'retry');
  assert.equal(fresh.location.hash, '#settings');
  for (const [action, expected] of [
    ['useLegacyUpdate', '{\n  "StopDistanceCarrot": "940",\n  "NewestC": 9007199254740993\n}\n'],
    ['previousLegacyUpdate:0', LEGACY_EXPORTED_JSON],
    ['keepTabBackup', TAB_EXPORTED_JSON],
  ]) {
    const session = new Map(fixture.session), storage = new Map(fixture.storage);
    const restored = loadDemo({ session, storage, hosted: true, href: fresh.location.href, startup: true });
    assertLegacyChoice(restored);
    restored.click({ action });
    assert.equal(await restored.exportedText(), expected, action);
    assert.equal(await loadDemo({ session, storage, hosted: true, startup: true }).exportedText(), expected, action + ': the selected candidate survives refresh');
    if (action !== 'useLegacyUpdate') assert.equal(storage.get(LEGACY_UPDATE_KEY), newestRaw, 'an older selection never removes the newest shared candidate');
  }
});

const TRANSITION_BACKUPS = {
  A: { json: TAB_BACKUP_JSON, text: TAB_EXPORTED_JSON },
  B: {
    json: LEGACY_BACKUP_JSON.replace('"StopDistanceCarrot": 800', '"StopDistanceCarrot": "785"').replace('"FutureUnknown"', '"LegacyB"'),
    text: LEGACY_EXPORTED_JSON.replace('"StopDistanceCarrot": 800', '"StopDistanceCarrot": "785"').replace('"FutureUnknown"', '"LegacyB"'),
  },
  C: {
    json: '{"StopDistanceCarrot":"843","ChosenC":{ "integer":9007199254740993, "nested":[false,1.234567890123456789012345,null,"  C  "] }}',
    text: '{\n  "StopDistanceCarrot": "843",\n  "ChosenC": { "integer":9007199254740993, "nested":[false,1.234567890123456789012345,null,"  C  "] }\n}\n',
  },
  D: {
    json: '{"StopDistanceCarrot":"915","LatestD":{ "integer":9007199254740997, "nested":[true,9.876543210987654321098765,null,"  D  "] }}',
    text: '{\n  "StopDistanceCarrot": "915",\n  "LatestD": { "integer":9007199254740997, "nested":[true,9.876543210987654321098765,null,"  D  "] }\n}\n',
  },
};
const transitionLegacyRaw = name => `{"target":"${LEGACY_TARGET}","backup":${TRANSITION_BACKUPS[name].json}}`;

function transitionFixture() {
  const fixture = legacyUpdateFixture();
  fixture.legacyRaw = transitionLegacyRaw('B');
  fixture.storage.set(LEGACY_UPDATE_KEY, fixture.legacyRaw);
  return fixture;
}

async function commitTransition(demo, action) {
  if (action === 'chooseLegacy') demo.click({ action: 'useLegacyUpdate' });
  else if (action === 'keepTab') demo.click({ action: 'keepTabBackup' });
  else if (action === 'importC') await demo.importText(TRANSITION_BACKUPS.C.json, 'chosen C.json');
  else if (action === 'newDemo') demo.click({ action: 'new' });
  else assert.fail('unknown transition action: ' + action);
}

function assertTransitionBlocked(demo, message) {
  assert.equal(demo.run('state.recoveryBlocked'), true, message);
  const downloads = demo.downloads.length;
  demo.click({ action: 'export' });
  assert.equal(demo.downloads.length, downloads, 'blocked recovery cannot export an invented default or stale dataset');
}

test('Update transition regression: identical legacy bytes never reuse a previously resolved choice', async () => {
  const fixture = transitionFixture(), sessionFailure = {};
  const demo = loadDemo({ ...fixture, sessionFailure, hosted: true, search: `?version=${LEGACY_TARGET}`, startup: true });
  assertLegacyChoice(demo);
  sessionFailure.writeKeys = [LEGACY_UPDATE_KEY];
  await commitTransition(demo, 'importC');
  assert.equal(await demo.exportedText(), TRANSITION_BACKUPS.C.text);
  assert.equal(JSON.parse(fixture.session.get(TAB_DRAFT_KEY)).json + '\n', TRANSITION_BACKUPS.C.text);
  sessionFailure.writeKeys = [];
  fixture.storage.set(LEGACY_UPDATE_KEY, fixture.legacyRaw); // v1.0.16 rewrites the same bytes on a new update request.
  const fresh = loadDemo({ ...fixture, hosted: true, search: `?version=${LEGACY_TARGET}`, startup: true });
  assertTransitionBlocked(fresh, 'a fresh version landing requires a new choice even when B bytes match the old snapshot');
  fresh.click({ action: 'useLegacyUpdate' });
  assert.equal(await fresh.exportedText(), TRANSITION_BACKUPS.B.text);
  assert.equal(Object.hasOwn(await fresh.exported(), 'ChosenC'), false);
});

test('Update transition matrix preserves committed authority across persistence and next-entry boundaries', async t => {
  const defaults = await loadDemo({ hosted: true, startup: true }).exportedText();
  const selected = { chooseLegacy: TRANSITION_BACKUPS.B.text, keepTab: TRANSITION_BACKUPS.A.text, importC: TRANSITION_BACKUPS.C.text, newDemo: defaults };
  const actions = Object.keys(selected), failures = ['none', 'draftWrite', 'updateCleanupWrite'], nextEntries = ['reload', 'sameLegacy', 'differentLegacy', 'native'];
  const notApplicable = [];
  for (const action of actions) for (const failure of failures) for (const next of nextEntries) {
    const name = `${action} / ${failure} / ${next}`;
    // New-demo reset writes a cleared marker then removes DRAFT; it never writes DRAFT.
    if (action === 'newDemo' && failure === 'draftWrite') { notApplicable.push(name); continue; }
    const durable = action === 'newDemo' ? failure === 'none' : failure !== 'draftWrite';
    await t.test(name, async () => {
      const fixture = transitionFixture(), sessionFailure = {};
      const demo = loadDemo({ ...fixture, sessionFailure, hosted: true, search: `?version=${LEGACY_TARGET}`, startup: true });
      assertLegacyChoice(demo);
      const snapshot = fixture.session.get(LEGACY_UPDATE_KEY);
      if (failure !== 'none') sessionFailure.writeKeys = [failure === 'draftWrite' ? TAB_DRAFT_KEY : LEGACY_UPDATE_KEY];
      await commitTransition(demo, action);
      const persistedDraft = fixture.session.get(TAB_DRAFT_KEY) ?? null;
      if (action !== 'newDemo' && durable) assert.equal(JSON.parse(persistedDraft).json + '\n', selected[action], 'the complete selected bytes reached DRAFT');
      if (!durable) {
        assert.equal(persistedDraft, fixture.draftRaw, 'failed persistence preserves the preceding complete tab record');
        assert.equal(fixture.session.get(LEGACY_UPDATE_KEY), snapshot, 'failed persistence preserves both unresolved candidates');
      }
      if (failure !== 'none') assert.match(backupStatus(demo), /저장|보관|실패|못/);
      if (['chooseLegacy', 'keepTab'].includes(action) && failure !== 'none') assertTransitionBlocked(demo, 'a failed selection remains blocked until recovery');
      else assert.equal(await demo.exportedText(), selected[action], 'a deliberate import/reset remains available in memory');
      if (next === 'native' && !durable) {
        demo.run('updateState.latest="v"+DEMO_VERSION;updateState.assetUrl=`https://github.com/fullmetalsonic/webcarrot-offline-demo/releases/download/${updateState.latest}/webcarrot-offline-demo.html`');
        demo.click({ action: 'applyHostedUpdate' });
        assert.equal(demo.navigations.length, 0, 'an actual update action cannot navigate while required persistence still fails');
        assert.equal(fixture.session.get(LEGACY_UPDATE_KEY), snapshot, 'a failed native attempt leaves the complete unresolved handoff intact');
        if (['chooseLegacy', 'keepTab'].includes(action)) assertTransitionBlocked(demo, 'a failed selection cannot be bypassed through the update button');
        else assert.equal(await demo.exportedText(), selected[action], 'a refused native handoff retains the explicit in-memory import/reset');
        return;
      }
      sessionFailure.writeKeys = [];

      if (next === 'reload') {
        const restored = loadDemo({ ...fixture, hosted: true, href: demo.location.href, startup: true });
        if (durable) assert.equal(await restored.exportedText(), selected[action], 'ordinary reload uses the successful commit even if cleanup failed');
        else {
          assertLegacyChoice(restored);
          assert.equal(fixture.session.get(TAB_DRAFT_KEY), fixture.draftRaw);
        }
      } else if (next === 'sameLegacy' || next === 'differentLegacy') {
        const incoming = next === 'sameLegacy' ? 'B' : 'D';
        fixture.storage.set(LEGACY_UPDATE_KEY, transitionLegacyRaw(incoming));
        const fresh = loadDemo({ ...fixture, hosted: true, search: `?version=${LEGACY_TARGET}&matrix=1#backup`, startup: true });
        assertLegacyChoice(fresh);
        const choice = JSON.parse(fixture.session.get(LEGACY_UPDATE_KEY));
        assert.equal(choice.legacyRaw, transitionLegacyRaw(incoming), 'the new request is the primary legacy candidate');
        assert.equal(choice.draftRaw, action === 'newDemo' && durable ? null : persistedDraft, 'the last complete tab record remains the alternative');
        assert.equal(fresh.location.searchParams.has('version'), false);
        assert.equal(fresh.location.searchParams.get('matrix'), '1');
        assert.equal(fresh.location.hash, '#backup');
        fresh.click({ action: 'useLegacyUpdate' });
        assert.equal(await fresh.exportedText(), TRANSITION_BACKUPS[incoming].text);
      } else {
        const restored = loadDemo({ ...fixture, hosted: true, href: demo.location.href, startup: true });
        assert.equal(await restored.exportedText(), selected[action]);
        fixture.storage.delete(LEGACY_UPDATE_KEY); // Isolate the native handoff from an unrelated global legacy candidate.
        restored.run('storePendingUpdate(DEMO_VERSION)');
        fixture.session.delete(TAB_DRAFT_KEY); // Require restoration from the native handoff itself.
        const native = loadDemo({ ...fixture, hosted: true, search: `?version=${restored.run('DEMO_VERSION')}`, startup: true });
        assert.equal(await native.exportedText(), selected[action]);
        assert.equal(native.location.searchParams.has('version'), false);
      }
    });
  }
  assert.deepEqual(notApplicable, [
    'newDemo / draftWrite / reload', 'newDemo / draftWrite / sameLegacy', 'newDemo / draftWrite / differentLegacy', 'newDemo / draftWrite / native',
  ]);
  t.diagnostic('N/A: 4 new-demo/DRAFT-write injections because reset does not write DRAFT. Its real DRAFT-remove and UPDATE-marker-write failures are tested; no runnable assertion is skipped.');
});

test('Update transition read and remove boundaries retain recoverable originals', async t => {
  for (const next of ['reload', 'freshLegacy']) for (const key of [TAB_DRAFT_KEY, LEGACY_UPDATE_KEY]) {
    await t.test(`${next} / unreadable ${key === TAB_DRAFT_KEY ? 'DRAFT' : 'UPDATE'}`, async () => {
      const fixture = transitionFixture();
      const demo = loadDemo({ ...fixture, hosted: true, search: `?version=${LEGACY_TARGET}`, startup: true });
      await commitTransition(demo, 'importC');
      if (next === 'freshLegacy') fixture.storage.set(LEGACY_UPDATE_KEY, fixture.legacyRaw);
      const sessionBefore = [...fixture.session], storageBefore = [...fixture.storage];
      const options = { ...fixture, hosted: true, search: next === 'freshLegacy' ? `?version=${LEGACY_TARGET}` : '', startup: true };
      const blocked = loadDemo({ ...options, sessionFailure: { readKeys: [key] } });
      assertTransitionBlocked(blocked, 'unreadable authority is never replaced by defaults');
      assert.deepEqual([...fixture.session], sessionBefore);
      assert.deepEqual([...fixture.storage], storageBefore);
      const recovered = loadDemo(options);
      if (next === 'freshLegacy') { assertLegacyChoice(recovered); recovered.click({ action: 'useLegacyUpdate' }); }
      assert.equal(await recovered.exportedText(), TRANSITION_BACKUPS[next === 'freshLegacy' ? 'B' : 'C'].text);
    });
  }
  await t.test('native handoff / UPDATE remove failure', async () => {
    const session = new Map(), demo = loadDemo({ session, hosted: true, startup: true });
    await demo.importText(TRANSITION_BACKUPS.C.json, 'native C.json');
    demo.run('storePendingUpdate(DEMO_VERSION)');
    session.delete(TAB_DRAFT_KEY);
    const restored = loadDemo({ session, sessionFailure: { removeKeys: [LEGACY_UPDATE_KEY] }, hosted: true, startup: true });
    assert.equal(await restored.exportedText(), TRANSITION_BACKUPS.C.text);
    assert.match(backupStatus(restored), /정리|실패|못/);
    assert.equal(await loadDemo({ session, hosted: true, startup: true }).exportedText(), TRANSITION_BACKUPS.C.text);
  });
  await t.test('native handoff / DRAFT write failure', async () => {
    const session = new Map(), demo = loadDemo({ session, hosted: true, startup: true });
    await demo.importText(TRANSITION_BACKUPS.C.json, 'native C.json');
    demo.run('storePendingUpdate(DEMO_VERSION)');
    session.delete(TAB_DRAFT_KEY);
    const pending = session.get(LEGACY_UPDATE_KEY), search = `?version=${demo.run('DEMO_VERSION')}`;
    const restored = loadDemo({ session, sessionFailure: { writeKeys: [TAB_DRAFT_KEY] }, hosted: true, search, startup: true });
    assert.equal(await restored.exportedText(), TRANSITION_BACKUPS.C.text, 'the complete native payload remains available in memory');
    assert.equal(session.get(LEGACY_UPDATE_KEY), pending, 'a failed draft commit cannot consume the only complete handoff');
    assert.equal(restored.location.searchParams.has('version'), true);
    assert.equal(await loadDemo({ session, hosted: true, search, startup: true }).exportedText(), TRANSITION_BACKUPS.C.text);
  });
  await t.test('legacy selection / shared UPDATE remove failure', async () => {
    const fixture = transitionFixture(), storageFailure = { removeKeys: [LEGACY_UPDATE_KEY] };
    const demo = loadDemo({ ...fixture, storageFailure, hosted: true, search: `?version=${LEGACY_TARGET}`, startup: true });
    await commitTransition(demo, 'chooseLegacy');
    assert.equal(await demo.exportedText(), TRANSITION_BACKUPS.B.text);
    assert.equal(fixture.storage.get(LEGACY_UPDATE_KEY), fixture.legacyRaw);
    assert.match(backupStatus(demo), /정리|실패|못/);
    assert.equal(await loadDemo({ ...fixture, hosted: true, startup: true }).exportedText(), TRANSITION_BACKUPS.B.text);
    const fresh = loadDemo({ ...fixture, hosted: true, search: `?version=${LEGACY_TARGET}`, startup: true });
    assertLegacyChoice(fresh);
  });
  await t.test('new demo / DRAFT remove failure', async () => {
    const fixture = transitionFixture(), sessionFailure = { removeKeys: [TAB_DRAFT_KEY] };
    const demo = loadDemo({ ...fixture, sessionFailure, hosted: true, search: `?version=${LEGACY_TARGET}`, startup: true });
    await commitTransition(demo, 'newDemo');
    assert.equal(fixture.session.get(TAB_DRAFT_KEY), fixture.draftRaw, 'a failed reset never destroys the prior complete record');
    assert.match(backupStatus(demo), /메모리|지우지|못/);
    assert.equal(await loadDemo({ ...fixture, hosted: true, startup: true }).exportedText(), TRANSITION_BACKUPS.A.text, 'the warning identifies a memory-only reset; ordinary reload recovers the surviving original');
  });
});

test('Update transition stale-document commits become the current tab candidate without losing raw data', async t => {
  // v1.0.18 (6e13769) writes DRAFT without understanding a later format-2 choice record.
  const v18Persistence = `function draftRecord(){return {format:1,id:state.datasetId,revision:state.revision,sourceName:state.sourceName,imported:state.imported,sourceRecognized:state.sourceRecognized,dirty:[...state.dirty],json:backupJSON()};}
function persistDraft(){
 if(state.recoveryBlocked)return false;
 try{sessionStorage.setItem(DRAFT_STORAGE_KEY,JSON.stringify(draftRecord()));state.draftSaved=true;state.storageWarning='';}
 catch{state.draftSaved=false;state.storageWarning='이 탭에 임시 저장하지 못했습니다. 현재 메모리에서 편집은 가능하지만 새로고침·탭 닫기 전에 JSON을 내보내세요.';}
 renderBackupStatus();
 return state.draftSaved;
}`;
  for (const next of ['reload', 'native']) await t.test(next, async () => {
    const fixture = transitionFixture();
    const olderDocument = loadDemo({ ...fixture, hosted: true, startup: true });
    olderDocument.run(v18Persistence);
    const current = loadDemo({ ...fixture, hosted: true, search: `?version=${LEGACY_TARGET}`, startup: true });
    assertLegacyChoice(current);
    await olderDocument.importText(TRANSITION_BACKUPS.D.json, 'latest D.json');
    olderDocument.click({ set: 'StopDistanceCarrot', value: '916' });
    const expected = TRANSITION_BACKUPS.D.text.replace('"915"', '"916"');
    assert.equal(await olderDocument.exportedText(), expected);
    const committedRaw = fixture.session.get(TAB_DRAFT_KEY);
    assert.equal(Object.hasOwn(JSON.parse(committedRaw), 'resolvedUpdate'), false, 'the old document cannot mark a new choice resolved');
    const target = olderDocument.run('"v"+DEMO_VERSION');
    if (next === 'native') olderDocument.run(`storePendingUpdate(${JSON.stringify(target)})`);
    const restored = loadDemo({ ...fixture, hosted: true, search: next === 'native' ? `?version=${target}` : '', startup: true });
    if (next === 'reload') {
      assertLegacyChoice(restored);
      assert.equal(JSON.parse(fixture.session.get(LEGACY_UPDATE_KEY)).draftRaw, committedRaw, 'keep-tab offers the actual current record rather than frozen A');
      restored.click({ action: 'keepTabBackup' });
    } else assert.equal(restored.location.searchParams.get('version'), null, 'startup with a valid tab draft consumes the update URL');
    assert.equal(await restored.exportedText(), expected);
    assert.equal(await loadDemo({ ...fixture, hosted: true, startup: true }).exportedText(), expected);
  });
});

test('Actual file input commits the last selected file when reads finish in reverse order', async () => {
  const demo = loadDemo(), first = beginImport(demo, 'A.json'), last = beginImport(demo, 'B.json');
  last.resolve('{"StopDistanceCarrot":"800","BOnly":true}');
  await last.done;
  first.resolve('{"StopDistanceCarrot":"400","AOnly":true}');
  await first.done;
  assert.deepEqual(await demo.exported(), { StopDistanceCarrot: '800', BOnly: true });
  assert.match(demo.element('toast').textContent, /B\.json|내보냄/);
  assert.equal(demo.element('fileInput').value, '');
});

test('A failed last selection cannot revive an older in-flight import', async () => {
  const demo = loadDemo();
  await demo.importText('{"StopDistanceCarrot":"700","Keep":9007199254740993}', 'committed.json');
  const before = await demo.exportedText();
  const old = beginImport(demo, 'A.json'), latest = beginImport(demo, 'B.json');
  latest.resolve('{broken');
  await latest.done;
  old.resolve('{"StopDistanceCarrot":"400","Stale":true}');
  await old.done;
  assert.equal(await demo.exportedText(), before);
  assert.equal(demo.run('state.dirty.size'), 0);
});

test('An import in progress blocks download, value edits, reset and new-demo actions', async () => {
  const demo = loadDemo();
  await demo.importJson({ StopDistanceCarrot: '700', Keep: [true, null] });
  const pending = beginImport(demo);
  demo.click({ action: 'export' });
  assert.equal(demo.downloads.length, 0, 'no download can misrepresent the pending file as loaded');
  demo.click({ set: 'StopDistanceCarrot', value: '750' });
  demo.click({ default: 'StopDistanceCarrot' });
  demo.click({ action: 'new' });
  assert.equal(demo.run('state.backup.StopDistanceCarrot'), '700');
  assert.equal(demo.run('state.dirty.size'), 0);
  pending.resolve('{"StopDistanceCarrot":"800","New":false}');
  await pending.done;
  assert.deepEqual(await demo.exported(), { StopDistanceCarrot: '800', New: false });
});

test('Read failures retain the last committed bytes and display an uncommitted-file warning', async () => {
  const demo = loadDemo();
  await demo.importText('{"StopDistanceCarrot":700,"exact":1.234567890123456789}', 'kept.json');
  const before = await demo.exportedText(), failed = beginImport(demo, 'unreadable.json');
  failed.reject(new Error('read failed'));
  await failed.done;
  assert.match(demo.element('toast').textContent, /실패|불러오지/);
  assert.equal(await demo.exportedText(), before);
  const tools = backupStatus(demo);
  assert.match(tools, /kept\.json/);
  assert.match(tools, /unreadable\.json/);
  assert.match(tools, /실패|미반영|불러오지|유지/);
});

test('Replacing a dataset closes numeric editors and rejects their old history entries', async () => {
  const demo = loadDemo();
  await demo.importJson({ StopDistanceCarrot: '600' });
  demo.click({ edit: 'StopDistanceCarrot' });
  demo.element('choiceNumber').value = '650';
  const oldEntry = structuredClone(demo.historyEntries.at(-1));
  await demo.importJson({ StopDistanceCarrot: '800', NewFile: true });
  assert.equal(demo.element('choiceOverlay').hidden, true);
  demo.dispatch('click', demo.element('choiceApply'), {}, 'choiceApply');
  demo.dispatch('popstate', null, { state: oldEntry }, 'window');
  assert.equal(demo.element('choiceOverlay').hidden, true, 'history never revives an editor for a different dataset');
  assert.equal(demo.run('state.choice'), null);
  assert.deepEqual(await demo.exported(), { StopDistanceCarrot: '800', NewFile: true });
});

test('Replacing a dataset invalidates the car confirmation and stale update dialog', async () => {
  const demo = loadDemo({ hosted: true });
  await demo.importJson({ CarSelected3: 'original car' });
  demo.click({ action: 'car' });
  demo.run('chooseCar("Ford Escape 2020-22")');
  const carEntry = structuredClone(demo.historyEntries.at(-1));
  demo.run('updateState.latest="99.0.0";updateState.assetUrl="https://github.com/fullmetalsonic/webcarrot-offline-demo/releases/download/v99.0.0/webcarrot-offline-demo.html";renderUpdateDialog()');
  const updateEntry = structuredClone(demo.historyEntries.at(-1));
  await demo.importJson({ CarSelected3: 'new car', Keep: true });
  assert.equal(demo.element('carModal').hidden, true);
  assert.equal(demo.element('updateOverlay').hidden, true);
  demo.dispatch('click', demo.element('confirmYes'), {}, 'confirmYes');
  for (const entry of [carEntry, updateEntry]) demo.dispatch('popstate', null, { state: entry }, 'window');
  assert.equal(demo.element('carModal').hidden, true);
  assert.equal(demo.element('updateOverlay').hidden, true);
  assert.deepEqual(await demo.exported(), { CarSelected3: 'new car', Keep: true });
});

test('Ordinary refresh restores raw tokens, types, absent keys, large unknown data and explicit edits', async () => {
  const session = new Map(), demo = loadDemo({ session, startup: true });
  const payload = 'future'.repeat(12000);
  const raw = `{"StopDistanceCarrot":700,"VEgoStopping":50.625000000000000000123,"Future":{"integer":9007199254740993,"ratio":1.234567890123456789012345,"nested":[true,false,null," 001 ","${payload}"]},"Null":null,"Toggle":true}`;
  await demo.importText(raw, '설정 원본.json');
  demo.click({ set: 'StopDistanceCarrot', value: '750' });
  const before = await demo.exportedText();
  demo.dispatch('pagehide', null, {}, 'window');
  const refreshed = loadDemo({ session, startup: true });
  assert.equal(await refreshed.exportedText(), before);
  assert.match(before, /50\.625000000000000000123/);
  assert.match(before, /9007199254740993/);
  assert.match(before, /1\.234567890123456789012345/);
  assert.equal(refreshed.run('state.dirty.has("StopDistanceCarrot")'), true);
  assert.match(backupStatus(refreshed), /설정 원본\.json/);
  assert.equal(Object.hasOwn(await refreshed.exported(), 'PathOffset'), false);
});

test('Session quota failures preserve memory and downloads and warn before leaving', async () => {
  const sessionFailure = { write: true }, demo = loadDemo({ sessionFailure, startup: true });
  await demo.importText('{"StopDistanceCarrot":700,"Unknown":9007199254740993}', 'quota.json');
  demo.click({ set: 'StopDistanceCarrot', value: '750' });
  assert.match(backupStatus(demo), /저장|보관|복구/);
  assert.match(backupStatus(demo), /실패|못|불가|초과|차단/);
  assert.equal((await demo.exported()).StopDistanceCarrot, '750');
  assert.match(await demo.exportedText(), /9007199254740993/);
  const leave = demo.dispatch('beforeunload', null, {}, 'window');
  assert.equal(leave.defaultPrevented, true, 'unsaved in-memory work requests the browser leave warning');
  sessionFailure.write = false;
  demo.click({ set: 'StopDistanceCarrot', value: '760' });
  const refreshed = loadDemo({ session: demo.session, startup: true });
  assert.equal((await refreshed.exported()).StopDistanceCarrot, '760');
});

test('Corrupt or unreadable session drafts never silently export defaults and can recover via import or new', async () => {
  for (const [raw, sessionFailure] of [['{bad', {}], ['null', {}], ['{"format":1,"json":"[]"}', {}], [null, { read: true }]]) {
    const session = new Map(raw === null ? [] : [['webcarrot-offline-demo:backup-draft:v1', raw]]);
    const demo = loadDemo({ session, sessionFailure, startup: true });
    demo.click({ action: 'export' });
    demo.click({ set: 'StopDistanceCarrot', value: '750' });
    assert.equal(demo.downloads.length, 0, 'unreadable draft is not silently replaced by an exportable default dataset');
    assert.match(backupStatus(demo), /복구|손상|읽|확인/);
    sessionFailure.read = false;
    await demo.importText('{"StopDistanceCarrot":"720","Recovered":true}', 'recover.json');
    assert.deepEqual(await demo.exported(), { StopDistanceCarrot: '720', Recovered: true });
  }
  const demo = loadDemo({ session: new Map([['webcarrot-offline-demo:backup-draft:v1', '{bad']]), startup: true });
  demo.click({ action: 'new' });
  assert.equal(Object.keys(await demo.exported()).length, DEFAULT_FILE_KEY_COUNT);
});

test('A stale tab pagehide cannot replace another tab update handoff or draft', async () => {
  const storage = new Map(), oneSession = new Map(), twoSession = new Map();
  const one = loadDemo({ storage, session: oneSession, hosted: true, startup: true });
  await one.importJson({ StopDistanceCarrot: '700', One: true });
  one.run('storePendingUpdate("99.0.0")');
  const two = loadDemo({ storage, session: twoSession, hosted: true, startup: true });
  await two.importJson({ StopDistanceCarrot: '900', Two: true });
  two.run('storePendingUpdate("99.0.0")');
  const sharedBefore = JSON.stringify([...storage]);
  one.click({ set: 'StopDistanceCarrot', value: '750' });
  one.dispatch('pagehide', null, {}, 'window');
  two.dispatch('pagehide', null, {}, 'window');
  assert.equal(JSON.stringify([...storage]), sharedBefore, 'pagehide does not write to another tab shared handoff');
  assert.deepEqual(await loadDemo({ storage, session: oneSession, hosted: true, startup: true }).exported(), { StopDistanceCarrot: '750', One: true });
  assert.deepEqual(await loadDemo({ storage, session: twoSession, hosted: true, startup: true }).exported(), { StopDistanceCarrot: '900', Two: true });
});

test('Explicit gap correction writes raw 4 to 3 while view and cancel retain the raw value', async () => {
  const demo = loadDemo();
  const fixture = { CarrotWebMode: '0', LongitudinalPersonalityMax: '3', CruiseGapLevels: 4, Unknown: null };
  await demo.importJson(fixture);
  demo.click({ choice: 'CruiseGapLevels' });
  demo.dispatch('click', demo.element('choiceCancel'), {}, 'choiceCancel');
  assert.deepEqual(await demo.exported(), fixture);
  demo.click({ choice: 'CruiseGapLevels' });
  demo.click({ choiceValue: '3' });
  assert.deepEqual(await demo.exported(), { ...fixture, CruiseGapLevels: '3' });
  await demo.importJson(fixture);
  demo.click({ default: 'CruiseGapLevels' });
  assert.deepEqual(await demo.exported(), { ...fixture, CruiseGapLevels: '3' });
});

test('Exports use a distinct official source identifier, original filename and collision-free timestamps', async () => {
  const demo = loadDemo();
  await demo.importText('{"StopDistanceCarrot":700}', '../원본 설정?.json');
  await demo.exportedText();
  await demo.exportedText();
  const names = demo.downloads.map(item => item.name);
  assert.notEqual(names[0], names[1], 'same-millisecond exports have distinct filenames');
  for (const name of names) {
    assert.match(name, /webcarrot_official/);
    assert.ok(name.includes(OFFICIAL_SHA.slice(0, 8)));
    assert.match(name, /원본_설정/);
    assert.doesNotMatch(name, /[\\/<>:"|?*]/);
  }
  assert.match(backupStatus(demo), /\.\.\/원본 설정\?\.json/);
});

test('Unknown-only flat objects remain valid and wrapper-shaped objects are preserved with a warning', async () => {
  const demo = loadDemo();
  const flat = { FutureA: '001', FutureB: 50, FutureC: true, FutureD: null };
  await demo.importJson(flat);
  assert.deepEqual(await demo.exported(), flat);
  for (const wrapper of [{ params: { StopDistanceCarrot: '700' } }, { backup: { StopDistanceCarrot: 700 }, version: 2 }]) {
    await demo.importJson(wrapper);
    assert.match(demo.element('toast').textContent + demo.element('backupStatus').innerHTML, /중첩|래퍼|wrapper|구조/);
    assert.deepEqual(await demo.exported(), wrapper, 'warning never unwraps or discards an unknown object');
  }
});

test('New demo and canceled file selection preserve deliberate lifecycle boundaries', async () => {
  const session = new Map(), demo = loadDemo({ session, startup: true });
  await demo.importJson({ StopDistanceCarrot: 700, Unknown: 'keep' });
  const before = await demo.exportedText();
  await demo.chooseFile(null);
  assert.equal(await demo.exportedText(), before, 'canceling the native chooser changes nothing');
  demo.confirmAnswer(false);
  demo.click({ action: 'new' });
  assert.equal(await demo.exportedText(), before);
  demo.confirmAnswer(true);
  demo.click({ action: 'new' });
  const defaults = await demo.exportedText();
  assert.equal(Object.keys(JSON.parse(defaults)).length, DEFAULT_FILE_KEY_COUNT);
  assert.equal(Object.hasOwn(JSON.parse(defaults), 'Unknown'), false);
  assert.equal(await loadDemo({ session, startup: true }).exportedText(), defaults, 'explicit new demo replaces the saved draft');
});

test('JSON edge tokens survive actual import events and malformed replacements leave committed data intact', async () => {
  const demo = loadDemo();
  const raw = String.raw`{"__proto__":{"kept":true},"constructor":"own","first":1,"duplicate":9007199254740993,"negativeZero":-0,"huge":1e400,"exponent":1.234567890123456789e-300,"escaped":"  \uD55C\uAE00 quotes\" and slash\\ and comma, colon: brace}  ","StopDistanceCarrot":"700"}`;
  await demo.importText(raw);
  const before = await demo.exportedText();
  for (const token of ['9007199254740993', '-0', '1e400', '1.234567890123456789e-300']) assert.ok(before.includes(token), token);
  assert.equal(Object.hasOwn(JSON.parse(before), '__proto__'), true);
  assert.equal(JSON.parse(before).constructor, 'own');
  for (const malformed of ['{"duplicate":1,"duplicate":9007199254740993}', 'null', '[]', 'true', '17', '"text"', '{"bad":NaN}', '{"bad":1,}', '{"bad":"unterminated}']) {
    await demo.importText(malformed, 'invalid.json');
    assert.match(demo.element('toast').textContent, /실패|불러오지/);
    assert.equal(await demo.exportedText(), before, malformed);
  }
});

test('A pointer gesture in flight cannot edit a newly imported dataset or a new demo', async () => {
  for (const replacement of ['import', 'new']) {
    const demo = loadDemo();
    await demo.importJson({ StopDistanceCarrot: '700', Unknown: true });
    const target = demo.button({ step: 'StopDistanceCarrot', delta: '1' });
    demo.dispatch('pointerdown', target, { pointerId: 7, button: 0, clientX: 0, clientY: 0 });
    if (replacement === 'import') await demo.importJson({ StopDistanceCarrot: '900', Replacement: true });
    else demo.click({ action: 'new' });
    const committed = await demo.exportedText();
    demo.advance(1500);
    demo.dispatch('pointerup', target, { pointerId: 7 });
    // Keep the VM target connected to also exercise the dataset guard for an overdue click echo.
    demo.dispatch('click', target, { detail: 1 });
    assert.equal(await demo.exportedText(), committed, replacement + ': held timer, release and synthetic click cannot replay an old edit');
  }
});

test('Stored BOOL coercion and inferred BOOL controls follow the official restore service without changing raw types', async () => {
  const demo = loadDemo();
  // Pinned params-service.py _coerce_bool: string true/1/yes/on, otherwise scalar truthiness.
  // ShowPathEnd and ShowRouteInfo infer BOOL; the other keys here are native BOOL.
  for (const name of ['VehicleNaviSchoolZoneControl', 'SoftHoldOnCancel', 'CanfdBlinkerKick', 'TeslaAutoSpeedLimit', 'ShowPathEnd', 'ShowRouteInfo', 'UseHiPass', 'VehicleNaviRouteDrive', 'VehicleNaviAtcSeparateSettings', 'VehicleNaviAtcMapChange']) {
    const p = demo.param(name);
    assert.deepEqual([p.min, p.max], [0, 1]);
    for (const raw of ['yes', 'ON', 'true', '1', 'false', 'off', '0', 'unexpected', 2, -1, 0, true, false]) {
      const expected = typeof raw === 'string' ? ['true', '1', 'yes', 'on'].includes(raw.toLowerCase()) : Boolean(raw);
      const fixture = { CarrotWebMode: '0', [name]: raw, Unknown: { original: true } };
      await demo.importJson(fixture);
      assert.match(demo.control(p), new RegExp(`aria-checked="${expected}"`), name + ': ' + JSON.stringify(raw));
      assert.deepEqual(await demo.exported(), fixture, 'display keeps the original token/type');
      demo.click({ set: name, value: expected ? '0' : '1' });
      assert.deepEqual(await demo.exported(), { ...fixture, [name]: expected ? '0' : '1' });
    }
  }
});

test('Official ATC and vNAVI menus retain source stages, moved detail rows and absent backup keys', async () => {
  const demo=loadDemo();
  const before=`{
  "CarrotWebMode": "0",
  "VehicleNaviAtcMode": 3.0,
  "VehicleNaviCurveSpeedFactor": "250",
  "FutureUnknown": {"precise":900719925474099312345,"values":[false,null," 01 "]}
}\n`;
  await demo.importText(before);
  assert.deepEqual(JSON.parse(demo.run('JSON.stringify(SCHEMA.menu.map(c=>c.id))')),['ATC','DRIVING','VEHICLE','DISPLAY','SYSTEM']);
  demo.click({action:'cat:ATC'});
  assert.match(demo.element('screen').innerHTML,/data-action="group:ATC_GENERAL"/);
  assert.match(demo.element('screen').innerHTML,/data-action="group:ATC_VNAVI"/);
  demo.click({action:'group:ATC_GENERAL'});
  assert.deepEqual([...demo.element('screen').innerHTML.matchAll(/data-param="([^"]+)"/g)].map(m=>m[1]),['AutoTurnControl','AutoTurnControlSpeedTurn','AutoTurnControlTurnEnd','AutoTurnMapChange']);
  demo.click({action:'detail:AutoTurnControl'});
  assert.match(demo.element('screen').innerHTML,/data-param="AutoTurnControlRightLaneChange"/);
  demo.click({action:'cat:ATC'});demo.click({action:'group:ATC_VNAVI'});
  const names=['VehicleNaviAtcSeparateSettings','VehicleNaviRouteDrive','VehicleNaviAtcMode','VehicleNaviAtcTurnSpeed','VehicleNaviAtcHighwaySpeed','UseHiPass','VehicleNaviAtcTurnEnd','VehicleNaviAtcMapChange','VehicleNaviAtcRightLaneChange'];
  assert.deepEqual([...demo.element('screen').innerHTML.matchAll(/data-param="([^"]+)"/g)].map(m=>m[1]),names);
  assert.match(demo.control(demo.param('VehicleNaviAtcMode')),/data-value="3"[^>]*aria-pressed="true"/);
  for(const name of names.filter(n=>n!=='VehicleNaviAtcMode'))assert.match(demo.card(demo.param(name)),/data-missing/);
  demo.click({action:'cat:DRIVING'});demo.click({action:'group:VNAVI'});
  assert.match(demo.element('screen').innerHTML,/data-param="VehicleNaviSectionAvgControl"/);
  assert.match(demo.element('screen').innerHTML,/data-param="VehicleNaviCurveSpeedFactor"/);
  assert.equal(await demo.exportedText(),before,'moving and viewing existing/new controls never fills absent backup keys');
  const factor=demo.param('VehicleNaviCurveSpeedFactor');
  assert.deepEqual([factor.min,factor.max,factor.default],[50,300,100]);
  demo.selectStep(factor,50);demo.press(factor,1);
  assert.equal(await demo.exportedText(),before.replace('"250"','"300"'));
});

test('Native INT binary controls do not present invalid boolean strings as a successfully restored ON value', async () => {
  const demo = loadDemo(), p = demo.param('CanfdHDA2');
  // Native INT in pinned common/params_keys.h; official restore int(value) rejects "True"/"yes".
  for (const raw of ['True', 'yes', 'false', 'legacy', '0x1', '0b1', '']) {
    const fixture = { CarrotWebMode: '0', CanfdHDA2: raw, Unknown: null };
    await demo.importJson(fixture);
    assert.doesNotMatch(demo.control(p), /aria-checked="true"/, raw + ': no misleading ON state');
    assert.match(demo.card(p), /유효|형식|복원|정수|지원하지/, 'invalid integer backup is visibly marked');
    assert.deepEqual(await demo.exported(), fixture);
    demo.click({ set: p.name, value: '1' });
    assert.deepEqual(await demo.exported(), { ...fixture, CanfdHDA2: '1' });
  }
  for (const [raw, restored] of [[0.5, 0], [1.5, 2], [-0.5, 0]]) {
    const fixture = { CarrotWebMode: '0', CanfdHDA2: raw, Unknown: null };
    await demo.importJson(fixture);
    assert.equal(demo.run('controlValue(BY_NAME.get("CanfdHDA2"))'), restored, 'native INT restore rounds ties to even');
    assert.deepEqual(await demo.exported(), fixture);
    demo.click({ set: p.name, value: '1' });
    assert.deepEqual(await demo.exported(), { ...fixture, CanfdHDA2: '1' });
  }
});

test('Repeated imports of the same filename clear only the committed dataset edits and chooser cancel keeps a pending read', async () => {
  const demo = loadDemo();
  await demo.importText('{"StopDistanceCarrot":700,"First":true}', 'same.json');
  demo.click({ set: 'StopDistanceCarrot', value: '750' });
  assert.equal(demo.run('state.dirty.size'), 1);
  const pending = beginImport(demo, 'same.json');
  await demo.chooseFile(null);
  pending.resolve('{"StopDistanceCarrot":800,"Second":true}');
  await pending.done;
  assert.deepEqual(await demo.exported(), { StopDistanceCarrot: 800, Second: true });
  assert.equal(demo.run('state.dirty.size'), 0);
  await demo.importText('{"StopDistanceCarrot":900,"Third":true}', 'same.json');
  assert.deepEqual(await demo.exported(), { StopDistanceCarrot: 900, Third: true });
});

test('Pending import blocks old car confirmation and hosted update navigation without losing the last backup', async () => {
  const demo = loadDemo({ hosted: true });
  await demo.importJson({ CarSelected3: 'original car', StopDistanceCarrot: '700' });
  demo.click({ action: 'car' });
  demo.run('chooseCar("Ford Escape 2020-22");updateState.latest="99.0.0";updateState.assetUrl="https://github.com/fullmetalsonic/webcarrot-offline-demo/releases/download/v99.0.0/webcarrot-offline-demo.html"');
  const pending = beginImport(demo);
  demo.dispatch('click', demo.element('confirmYes'), {}, 'confirmYes');
  demo.click({ action: 'applyHostedUpdate' });
  demo.click({ action: 'saveUpdateBackup' });
  assert.equal(demo.run('state.backup.CarSelected3'), 'original car');
  assert.equal(demo.navigations.length, 0);
  assert.equal(demo.downloads.length, 0);
  pending.resolve('{"CarSelected3":"replacement car"}');
  await pending.done;
  assert.deepEqual(await demo.exported(), { CarSelected3: 'replacement car' });
});

test('Hosted update refuses navigation after storage failure and retains the exportable in-memory data', async () => {
  const demo = loadDemo({ sessionFailure: { write: true }, hosted: true, startup: true });
  await demo.importText('{"StopDistanceCarrot":"700","Unknown":9007199254740993}', 'unsaved.json');
  demo.run('updateState.latest="99.0.0";updateState.assetUrl="https://github.com/fullmetalsonic/webcarrot-offline-demo/releases/download/v99.0.0/webcarrot-offline-demo.html"');
  demo.click({ action: 'applyHostedUpdate' });
  assert.equal(demo.navigations.length, 0);
  assert.match(demo.element('toast').textContent, /못|실패|백업|내보내/);
  assert.match(await demo.exportedText(), /9007199254740993/);
});

test('Explicit defaults insert missing keys while viewing and canceled edits leave them absent', async () => {
  const demo = loadDemo(), fixture = { Unknown: { exact: true } };
  for (const [name, value] of [['StopDistanceCarrot', '600'], ['CanfdHDA2', '0'], ['ShowModelView', '0'], ['CruiseGapLevels', '3']]) {
    await demo.importJson(fixture);
    demo.click({ action: 'detail:' + name });
    assert.deepEqual(await demo.exported(), fixture);
    demo.click({ default: name });
    assert.deepEqual(await demo.exported(), { ...fixture, [name]: value });
  }
  await demo.importJson(fixture);
  demo.click({ set: 'CanfdHDA2', value: '0' });
  assert.deepEqual(await demo.exported(), { ...fixture, CanfdHDA2: '0' });
  for (const raw of ['True', '0x1', '']) {
    await demo.importJson({ CanfdHDA2: raw });
    demo.click({ set: 'CanfdHDA2', value: '0' });
    assert.deepEqual(await demo.exported(), { CanfdHDA2: '0' }, 'explicit OFF canonicalizes an invalid stored integer');
  }
});

test('Draft metadata corruption is blocked and cleanup failures never destroy restored raw data', async () => {
  const key = 'webcarrot-offline-demo:backup-draft:v1', session = new Map();
  const seed = loadDemo({ session, hosted: true, startup: true });
  await seed.importText('{"StopDistanceCarrot":700,"Unknown":9007199254740993}', 'saved.json');
  const valid = JSON.parse(session.get(key));
  for (const patch of [{ format: 2 }, { id: '' }, { revision: -1 }, { sourceName: {} }, { imported: 'yes' },
    { sourceRecognized: -1 }, { dirty: [1] }, { dirty: ['missing'] }, { json: '{bad' }, { json: '[]' }]) {
    const corrupt = new Map([[key, JSON.stringify({ ...valid, ...patch })]]);
    const demo = loadDemo({ session: corrupt, startup: true });
    demo.click({ action: 'export' });
    assert.equal(demo.downloads.length, 0, JSON.stringify(patch));
    assert.match(backupStatus(demo), /손상|확인|복원|차단/);
  }
  seed.run('storePendingUpdate(DEMO_VERSION)');
  session.delete(key); // Exercise the real startup handoff path when no ordinary draft is available.
  const removeFailure = loadDemo({ session, sessionFailure: { remove: true }, hosted: true, startup: true });
  assert.match(backupStatus(removeFailure), /정리|실패|못/);
  assert.match(await removeFailure.exportedText(), /9007199254740993/);
});

test('All 206 native INT controls display the actual restored readback without normalizing untouched exports', async () => {
  const demo = loadDemo();
  assert.equal(NATIVE_INT_KEYS.length, 206);
  assert.equal(new Set(NATIVE_INT_KEYS).size, 206);
  assert.equal(INT_RESTORE_CASES.length, 43);
  for (const [raw, restored] of INT_RESTORE_CASES.filter(([, value]) => value !== null)) {
    const fixture = { ...Object.fromEntries(NATIVE_INT_KEYS.map(name => [name, raw])), FutureUnknown: ['001', null] };
    await demo.importJson(fixture);
    for (const name of NATIVE_INT_KEYS) {
      assert.ok(demo.param(name), name + ': present in the pinned official schema');
      const expected = name === 'CruiseGapLevels' ? (restored > 0 ? Math.min(3, Math.max(2, restored)) : 3) : restored;
      assert.equal(demo.run(`controlValue(effectiveParam(BY_NAME.get(${JSON.stringify(name)})))`), expected, name + ': ' + JSON.stringify(raw));
    }
    assert.deepEqual(await demo.exported(), fixture, 'display never rewrites imported native INT tokens');
    assert.equal(demo.run('state.dirty.size'), 0);
  }
});

test('Rejected native INT values remain intact with a warning and cannot step from an invented prior value', async () => {
  const demo = loadDemo();
  for (const [raw] of INT_RESTORE_CASES.filter(([, value]) => value === null)) {
    const fixture = { ...Object.fromEntries(NATIVE_INT_KEYS.map(name => [name, raw])), FutureUnknown: true };
    await demo.importJson(fixture);
    for (const name of NATIVE_INT_KEYS) {
      assert.match(demo.card(demo.param(name)), /data-raw-hint[^>]*>[^<]*(?:원본|복원|형식)/, name + ': ' + JSON.stringify(raw));
    }
    for (const p of demo.numeric) demo.press(p, 1);
    assert.deepEqual(await demo.exported(), fixture, 'invalid/overflow input never silently turns into a default plus one');
    assert.equal(demo.run('state.dirty.size'), 0);
  }
});

test('All numeric production clicks step after native typed restore, including ties and JSON booleans', async () => {
  const demo = loadDemo();
  for (const p of demo.numeric) {
    assert.ok(NATIVE_INT_KEYS.includes(p.name), p.name + ': native INT source classification');
    for (const [raw, restored] of [['2.5', 2], ['3.5', 4], ['-2.5', -2], [true, 1], [false, 0], ['1e1', 10]]) {
      for (const sign of [-1, 1]) {
        const fixture = { CarrotWebMode: '0', [p.name]: raw, FutureUnknown: { untouched: true } };
        await demo.importJson(fixture);
        const expected = normalizeSettingNumericValue(restored + sign, p, restored);
        demo.press(p, sign);
        // A clamped no-op keeps the untouched source token/type, as the preservation contract requires.
        const after = expected === restored ? fixture : { ...fixture, [p.name]: String(expected) };
        assert.deepEqual(await demo.exported(), after, p.name + ': ' + JSON.stringify(raw) + ' / ' + sign);
      }
    }
  }
  const p = demo.param('AutoGasTokSpeed');
  for (const [raw, expected] of [['2.5', '3'], [true, '2']]) {
    await demo.importJson({ CarrotWebMode: '0', [p.name]: raw });
    demo.press(p, 1);
    assert.deepEqual(await demo.exported(), { CarrotWebMode: '0', [p.name]: expected });
  }
  demo.direct(p, '2.5');
  assert.equal((await demo.exported())[p.name], '3', 'explicit UI numeric entry continues to use Math.round');
});

test('Vehicle gap capability uses restored native INT readback rather than the raw token spelling', async () => {
  const demo = loadDemo(), p = demo.param('CruiseGapLevels');
  for (const [raw, max] of [['4.0', 4], ['4e0', 4], ['4.5', 4], ['3.5', 4], ['+04', 4],
    ['٤.٥', 4], ['４.５', 4], [4.5, 4], [true, 3], [false, 3], ['4.6', 3], ['4x', 3], [null, 3], [{}, 3], ['2147483648', 3]]) {
    const fixture = { CarrotWebMode: '0', LongitudinalPersonalityMax: raw, CruiseGapLevels: '4', FutureUnknown: null };
    await demo.importJson(fixture);
    const capabilityHint = demo.card(p).match(/<div[^>]*data-capability[^>]*>([\s\S]*?)<\/div>/)?.[1];
    if (raw === '4x' || raw === null || typeof raw === 'object' || raw === '2147483648') {
      assert.ok(capabilityHint, JSON.stringify(raw) + ': invalid capability is explicitly marked');
      assert.match(capabilityHint, /실제 지원 개수는 확인되지/);
      assert.match(capabilityHint, /3개 메뉴 미리보기/);
      assert.match(capabilityHint, /원본 값은 유지/);
    } else assert.equal(capabilityHint, undefined, 'valid native integer capability has no invalid-input warning');
    demo.click({ choice: p.name });
    const values = [...demo.element('choiceBody').innerHTML.matchAll(/data-choice-value="([^"]+)"/g)].map(match => Number(match[1]));
    assert.deepEqual(values, max === 4 ? [2, 3, 4] : [2, 3], JSON.stringify(raw));
    assert.deepEqual(await demo.exported(), fixture);
    demo.dispatch('click', demo.element('choiceCancel'), {}, 'choiceCancel');
  }
  await demo.importJson({ CarrotWebMode: '0', FutureUnknown: true });
  demo.click({ choice: p.name });
  assert.deepEqual([...demo.element('choiceBody').innerHTML.matchAll(/data-choice-value="([^"]+)"/g)].map(match => Number(match[1])), [2, 3]);
  assert.doesNotMatch(demo.card(p), /data-capability/, 'absent capability retains the ordinary three-level default');
  assert.deepEqual(await demo.exported(), { CarrotWebMode: '0', FutureUnknown: true });
});

test('Language labels and choice selection trim and match case without normalizing imported JSON', async () => {
  const demo = loadDemo(), p = demo.param('SoundLanguageSetting');
  // Pinned setting.js getSoundLanguageSettingOptionLabel and case-insensitive option matching.
  for (const [raw, code, label] of [[' KO ', 'ko', '한국어'], ['EN', 'en', 'English'], [' zh-chs ', 'zh-CHS', '中文'],
    [' AuTo ', 'auto', '자동'], ['', 'auto', '자동'], ['   ', 'auto', '자동'], [' future-lang ', null, 'future-lang']]) {
    const fixture = { SoundLanguageSetting: raw, FutureUnknown: null };
    await demo.importJson(fixture);
    assert.ok(demo.control(p).includes(`>${label}</button>`), JSON.stringify(raw));
    demo.click({ choice: p.name });
    const active = [...demo.element('choiceBody').innerHTML.matchAll(/class="active" data-choice-value="([^"]+)"/g)].map(match => match[1]);
    assert.deepEqual(active, code ? [code] : [], JSON.stringify(raw));
    demo.dispatch('click', demo.element('choiceCancel'), {}, 'choiceCancel');
    assert.deepEqual(await demo.exported(), fixture, 'display and cancel keep the exact source token');
    demo.click({ choice: p.name });
    demo.click({ choiceValue: 'en' });
    assert.deepEqual(await demo.exported(), { ...fixture, SoundLanguageSetting: 'en' }, 'explicit option selection uses the canonical source code');
  }
});

test('A captured step release consumes a retargeted native click but permits the next tap and keyboard activation', async () => {
  for (const pointerType of ['mouse', 'touch']) {
    const demo = loadDemo(), p = demo.param('CenterToFrontRatio');
    await demo.importJson({ CarrotWebMode: '0', [p.name]: '31', FutureUnknown: true });
    const minus = demo.button({ step: p.name, delta: '-1' }), edit = demo.button({ edit: p.name });
    const pointer = { pointerId: 73, pointerType, button: 0, isPrimary: true, clientX: 120, clientY: 200 };
    demo.dispatch('pointerdown', minus, pointer);
    demo.dispatch('pointerup', minus, pointer);
    assert.equal(demo.run(`state.backup.${p.name}`), '0');
    // At the observed 768px layout, 31 -> 0 reflows the value button under the release point.
    demo.dispatch('click', edit, { ...pointer, detail: 1 });
    assert.equal(demo.run('state.choice'), null, 'the original physical press cannot also open the editor');
    assert.equal(demo.element('choiceOverlay').hidden, true);
    demo.dispatch('pointerdown', edit, { ...pointer, pointerId: 74 });
    demo.dispatch('pointerup', edit, { ...pointer, pointerId: 74 });
    demo.dispatch('click', edit, { ...pointer, pointerId: 74, detail: 1 });
    assert.equal(demo.run('state.choice.name'), p.name, 'a fresh physical tap opens the editor');
    demo.dispatch('click', demo.element('choiceCancel'), {}, 'choiceCancel');
    demo.dispatch('pointerdown', minus, { ...pointer, pointerId: 75 });
    demo.dispatch('pointerup', minus, { ...pointer, pointerId: 75 });
    demo.dispatch('click', edit, { detail: 0 });
    assert.equal(demo.run('state.choice.name'), p.name, 'keyboard activation remains available during echo suppression');
  }
});

test('Source Python Unicode 15 keeps all 68 decimal blocks valid without normalizing their raw JSON', async () => {
  const demo = loadLegacy(), p = demo.param('AutoGasTokSpeed'), gap = demo.param('CruiseGapLevels');
  assert.equal(SOURCE_UNICODE15_ZEROES.length, 68);
  for (const zero of SOURCE_UNICODE15_ZEROES) {
    for (let digit = 0; digit <= 9; digit++) {
      const raw = String.fromCodePoint(zero + digit);
      assert.equal(demo.run(`parseBackupInteger(${JSON.stringify(raw)})`), digit, 'source decimal U+' + (zero + digit).toString(16));
    }
    const raw = String.fromCodePoint(zero + 4) + '.' + String.fromCodePoint(zero + 5);
    const fixture = { CarrotWebMode: '0', AutoGasTokSpeed: raw, LongitudinalPersonalityMax: raw, CruiseGapLevels: '4', Unknown: true };
    await demo.importJson(fixture);
    assert.equal(demo.run('controlValue(BY_NAME.get("AutoGasTokSpeed"))'), 4);
    assert.doesNotMatch(demo.card(gap), /data-capability/);
    demo.click({ choice: gap.name });
    assert.deepEqual([...demo.element('choiceBody').innerHTML.matchAll(/data-choice-value="([^"]+)"/g)].map(match => Number(match[1])), [2, 3, 4]);
    demo.dispatch('click', demo.element('choiceCancel'), {}, 'choiceCancel');
    assert.deepEqual(await demo.exported(), fixture);
    demo.press(p, 1);
    assert.deepEqual(await demo.exported(), { ...fixture, AutoGasTokSpeed: '5' });
  }
});

test('Future Unicode decimal blocks rejected by the source cannot enable a fourth gap or fabricate a step value', async () => {
  const demo = loadLegacy(), p = demo.param('AutoGasTokSpeed'), gap = demo.param('CruiseGapLevels');
  assert.equal(POST_SOURCE_UNICODE_ZEROES.length, 8);
  for (const zero of POST_SOURCE_UNICODE_ZEROES) {
    for (let digit = 0; digit <= 9; digit++) {
      const raw = String.fromCodePoint(zero + digit);
      assert.equal(demo.run(`parseBackupInteger(${JSON.stringify(raw)})`), null, 'source rejects U+' + (zero + digit).toString(16));
    }
    const raw = String.fromCodePoint(zero + 4);
    const fixture = { CarrotWebMode: '0', AutoGasTokSpeed: raw, LongitudinalPersonalityMax: raw, CruiseGapLevels: '4', Unknown: null };
    await demo.importJson(fixture);
    const before = await demo.exportedText();
    assert.match(demo.card(p), /data-raw-hint/);
    assert.match(demo.card(gap), /data-capability[^>]*>[^<]*실제 지원 개수는 확인되지/);
    demo.click({ choice: gap.name });
    assert.deepEqual([...demo.element('choiceBody').innerHTML.matchAll(/data-choice-value="([^"]+)"/g)].map(match => Number(match[1])), [2, 3]);
    demo.dispatch('click', demo.element('choiceCancel'), {}, 'choiceCancel');
    demo.press(p, 1);
    demo.press(p, -1);
    assert.equal(await demo.exportedText(), before, 'invalid source characters remain exact until an explicit valid edit');
    assert.equal(demo.run('state.dirty.size'), 0);
  }
});

// Frozen equations from official units.js (Git blob 9e8fb7acccbc8357fdfdc6a3de346855d52edc30).
function sourceDisplayUnits(p, metric) {
  let scale = 1, precision = 4;
  let unit = { speedKph: 'km/h', speedSelected: 'km/h', distanceCm: 'cm', distanceM: 'm', timeSec: 's', timeMs: 'ms', timeMin: 'min', percent: '%', degree: 'deg' }[p.display_unit] || '';
  if (!metric) {
    if (p.display_unit === 'speedKph') { scale = 1 / 1.609344; unit = 'mph'; precision = 2; }
    if (p.display_unit === 'speedSelected') unit = 'mph';
    if (p.display_unit === 'distanceCm') { scale = 1 / 30.48; unit = 'ft'; }
    if (p.display_unit === 'distanceM') {
      const miles = Math.max(Math.abs(p.min), Math.abs(p.max)) >= 1609.344;
      scale = miles ? 1 / 1609.344 : 1 / 0.3048; unit = miles ? 'mi' : 'ft'; precision = miles ? 5 : 3;
    }
  }
  const sentinel = v => (p.unit_sentinels || []).includes(Number(v));
  const display = v => sentinel(v) ? Number(v) : Number(v) * scale;
  const raw = v => sentinel(v) ? Number(v) : Number(v) / scale;
  const number = v => scale === 1 ? String(v) : String(Number(display(v).toFixed(precision)));
  return { display, raw, number, step: unit === 'mi' ? 0.01 : 1, format: v => sentinel(v) ? String(v) : number(v) + unit };
}

test('Metric and imperial editor formatting matches the official equations for all declared integer values', async () => {
  const demo = loadDemo();
  for (const metric of [true, false]) {
    await demo.importJson({ IsMetric: metric });
    for (const p of demo.params.filter(p => p.display_unit)) {
      const oracle = sourceDisplayUnits(p, metric);
      const actual = JSON.parse(demo.run(`JSON.stringify((()=>{const p=BY_NAME.get(${JSON.stringify(p.name)}),u=getSettingUnits(p),a=[];for(let v=p.min;v<=p.max;v++)a.push([u.format(v),Math.round(u.toRaw(u.number(v)))]);return a})())`));
      assert.deepEqual(actual, Array.from({length:p.max-p.min+1}, (_,i) => [oracle.format(p.min+i),p.min+i]), `${p.name}:${metric}`);
    }
  }
  assert.equal(demo.run('settingValueLabel(BY_NAME.get("AutoNaviSpeedBumpSpeed"),35)'), '21.75mph');
  assert.equal(demo.run('settingValueLabel(BY_NAME.get("StopDistanceCarrot"),600)'), '19.685ft');
  assert.equal(demo.run('settingValueLabel(BY_NAME.get("AutoRoadSpeedLimitOffset"),-1)'), '-1');
  for (const [raw, metric] of [[false,false],['0',false],['False',false],[' yes ',true],[null,false],['1',true]]) {
    await demo.importJson({CarrotWebMode:'0',IsMetric:raw});
    assert.equal(demo.run('getSettingUnits(BY_NAME.get("AutoGasTokSpeed")).unit'), metric?'km/h':'mph');
    assert.deepEqual(await demo.exported(), {CarrotWebMode:'0',IsMetric:raw});
  }
});

test('Legacy web: Every numeric row and multiplier steps in imperial display units then commits native raw integers', async () => {
  const demo = loadDemo();
  await demo.importJson({ CarrotWebMode: '0', IsMetric: false });
  for (const p of demo.numeric) {
    const u = sourceDisplayUnits(p, false);
    for (const factor of EXPECTED_STEPS) {
      demo.selectStep(p, factor);
      for (const current of new Set([p.min,p.min+1,Math.round((p.min+p.max)/2),p.max-1,p.max])) {
        for (const sign of [-1,1]) {
          demo.setRaw(p.name,current);
          demo.press(p,sign);
          const displayNext=nextStepValue({current:u.display(current),fallback:u.display(p.default),step:factor*u.step,sign,min:u.display(p.min),max:u.display(p.max)});
          assert.equal(Number(demo.run(`state.backup[${JSON.stringify(p.name)}]`)),normalizeSettingNumericValue(u.raw(displayNext),p,current),`${p.name}:${current}:x${factor}:${sign}`);
        }
      }
    }
  }
});

test('Converted no-op dialogs, missing-key previews and import/edit/reload/export preserve original raw tokens', async () => {
  const storage=new Map(),session=new Map(),demo=loadDemo({storage,session}),p=demo.param('AutoNaviSpeedBumpSpeed');
  const text=String.raw`{
  "IsMetric": "False",
  "AutoNaviSpeedBumpSpeed": 35.0,
  "StopDistanceCarrot": " 0600 ",
  "AutoTurnControlRightLaneChange": "1609",
  "FutureUnknown": {"precise":900719925474099312345,"decimal":1.000000000000000000001},
  "VehicleNaviCurveControl": true
}`;
  await demo.importText(text);
  demo.click({edit:p.name});
  assert.match(demo.element('choiceBody').innerHTML,/value="21.75"/);
  demo.direct(p,' 21.75 ');
  assert.equal((await demo.exportedText()).trim(),text);
  demo.direct(demo.param('StopDistanceCarrot'),'19.685');
  assert.equal((await demo.exportedText()).trim(),text);
  demo.direct(demo.param('AutoTurnControlRightLaneChange'),'0.99979');
  assert.equal((await demo.exportedText()).trim(),text);
  const absent=demo.param('VehicleNaviCurveSpeedFactor');
  demo.click({edit:absent.name});demo.run('closeChoice()');
  assert.equal((await demo.exportedText()).trim(),text,'preview/cancel does not insert new settings');
  demo.direct(p,'25');
  const edited=text.replace('"AutoNaviSpeedBumpSpeed": 35.0','"AutoNaviSpeedBumpSpeed": "40"');
  assert.equal((await demo.exportedText()).trim(),edited);
  const reloaded=loadDemo({storage,session,startup:true});
  assert.equal((await reloaded.exportedText()).trim(),edited);
  for(const invalid of ['', 'bogus', 'Infinity']) {reloaded.direct(p,invalid);assert.equal((await reloaded.exportedText()).trim(),edited);}
  reloaded.direct(p,'1000');
  assert.equal((await reloaded.exported()).AutoNaviSpeedBumpSpeed,'100');
});

test('Official file backup covers 245 menu keys and 25 device keys without inventing device history', async () => {
  const demo = loadDemo({ startup: true });
  const keys = JSON.parse(demo.run('JSON.stringify([...FILE_KEYS].sort())'));
  const deviceKeys = JSON.parse(demo.run('JSON.stringify(DEVICE_PARAMS.map(p=>p.name))'));
  // get_all_param_values_for_backup() on the pinned native registry, sorted and joined with LF.
  assert.equal(createHash('sha256').update(keys.join('\n')).digest('hex'), '838473c4da64f0a3ac46769ffbac97a03695c9300c7f1d2eaa29ef58fcc58e73');
  assert.equal(keys.length, 270);
  assert.equal(deviceKeys.length, 25);
  assert.equal(new Set(deviceKeys).size, 25);
  const defaults = await demo.exported();
  assert.deepEqual(Object.keys(defaults).sort(), keys.filter(key => !deviceKeys.includes(key)));
  assert.equal(defaults.CarrotCruiseMode, '0');
  assert.deepEqual(demo.params.filter(p => !keys.includes(p.name)).map(p => p.name).sort(),
    ['DriverMonitoringEnabled','MapboxStyle','ModelVSignalDecel','ShowPathEnd','ShowRouteInfo']);
  for (const key of ['DriverMonitoringEnabled','ModelVSignalDecel']) assert.match(demo.card(demo.param(key)), /data-excluded/);
  assert.ok(demo.run('CAR_CATALOG.Genesis.includes("Genesis GV80 PE (with HDA II) 2027")'));
  demo.click({ tab: 'tools' });
  assert.match(demo.element('screen').innerHTML, /CD210 · Scarab · K-model Nav.*설정 백업에 포함되지 않습니다/);
  demo.click({ action: 'deviceInfo' });
  assert.match(demo.element('screen').innerHTML, /25개 중 0개/);
  const fixture = Object.fromEntries(deviceKeys.map((key,i)=>[key, ' '+i+' ']));
  await demo.importJson(fixture);
  assert.equal(demo.run('state.sourceRecognized'), 25);
  demo.click({ action: 'deviceInfo' });
  const groups = [...demo.element('screen').innerHTML.matchAll(/data-action="(deviceGroup:[^"]+)"/g)];
  const rows = [];
  for (const [,action] of groups) {
    demo.click({ action });
    const html = demo.element('screen').innerHTML;
    rows.push(...[...html.matchAll(/data-device-key="([^"]+)"/g)].map(m=>m[1]));
    demo.run('back()');
    assert.equal(demo.run('state.stage'), 'device');
  }
  assert.deepEqual(rows, deviceKeys);
  assert.deepEqual(await demo.exported(), fixture);
});

test('Device controls edit the original keys, cycle four personalities and preserve raw tokens across reload', async () => {
  const session = new Map(), demo = loadDemo({ startup: true, session });
  await demo.importText(String.raw`{"LanguageSetting":"ja","OpenpilotEnabledToggle":true,"DisengageOnAccelerator":" 0 ","IsMetric":"True","LongitudinalPersonality":" 01 ","LongitudinalPersonalityMax":"4","ModelVSignalDecel":"1","DisableDM":"001","UptimeOnroad":0.1234567890123456789,"Future":{"n":9007199254740993,"v":[null,true," 0 "]}}`);
  demo.click({ action: 'deviceInfo' });
  demo.click({ action: 'deviceGroup:Device' });
  assert.equal((demo.element('screen').innerHTML.match(/<option /g)||[]).length,12);
  const lang = demo.element('deviceLanguage');
  lang.value = 'ko';
  demo.dispatch('change', lang);
  demo.run('back()');
  demo.click({ action: 'deviceGroup:Toggles' });
  for (const [key, initial, final] of [['OpenpilotEnabledToggle','true','False'],['DisengageOnAccelerator','false','True'],['IsMetric','true','False']]) {
    assert.match(demo.element('screen').innerHTML, new RegExp(`aria-checked="${initial}"[^>]+data-device="${key}"`));
    demo.click({device:key,value:final});
  }
  for (const value of ['2','3','0','1','2']) {
    demo.click({device:'LongitudinalPersonality'});
    assert.equal(demo.run('state.backup.LongitudinalPersonality'),value);
  }
  assert.equal(demo.run('getSettingUnits(BY_NAME.get("VehicleNaviAtcTurnSpeed")).unit'),'mph');
  assert.equal(demo.run('state.dirty.size'),5);
  const text = await demo.exportedText();
  for (const token of ['"LanguageSetting": "ko"','"OpenpilotEnabledToggle": "False"','"DisengageOnAccelerator": "True"','"IsMetric": "False"','"LongitudinalPersonalityMax": "4"','"ModelVSignalDecel": "1"','"DisableDM": "001"','0.1234567890123456789','{"n":9007199254740993,"v":[null,true," 0 "]}']) assert.ok(text.includes(token),token);
  const reloaded = loadDemo({startup:true,session,navEntries:demo.historyEntries});
  assert.equal(reloaded.run('state.stage'),'deviceGroup');
  assert.equal(await reloaded.exportedText(),text);
});

test('Device search and guarded edits handle malformed and missing values without modifying read-only fields', async () => {
  const demo = loadDemo({startup:true});
  await demo.importJson({TimezoneName:'<img src=x>', IsMetric: ['False'], LanguageSetting: 'unknown', RouteCount:12});
  const before = await demo.exportedText();
  demo.click({action:'deviceInfo'});
  demo.click({action:'deviceGroup:Device'});
  assert.doesNotMatch(demo.element('screen').innerHTML, /<img/);
  assert.match(demo.element('screen').innerHTML, /미등록 언어/);
  for (const key of ['RouteCount','DisableDM','HasAcceptedTerms','ModelVSignalDecel','internal-selection','IsMetric','LanguageSetting']) demo.click({device:key,value:'BAD'});
  assert.equal(await demo.exportedText(),before);
  demo.click({action:'search'});
  const search = demo.element('searchInput');
  search.value='미터법';
  demo.dispatch('input',search);
  assert.match(demo.element('searchContent').innerHTML,/data-device-key="IsMetric"/);
  demo.click({device:'IsMetric',value:'True'});
  assert.deepEqual(await demo.exported(),{...JSON.parse(before),IsMetric:'True'});
  const pending = beginImport(demo,'new.json');
  demo.click({device:'LongitudinalPersonality'});
  assert.equal(demo.run('state.dirty.size'),1);
  pending.resolve('{"IsMetric":"True"}');
  await pending.done;
  demo.click({device:'LongitudinalPersonality'});
  assert.deepEqual(await demo.exported(),{IsMetric:'True',LongitudinalPersonality:'2'});
});

test('Unchanged direct input cannot convert invalid backup values through a display unit', async () => {
  const demo = loadDemo(), p = demo.param('VehicleNaviAtcTurnSpeed');
  for (const raw of ['0x10',[12],null,' 0x10 ']) {
    await demo.importJson({IsMetric:'False',[p.name]:raw});
    const before = await demo.exportedText();
    demo.click({edit:p.name});
    const initial=demo.run('state.choice.initial');
    demo.element('choiceNumber').value=initial;
    demo.dispatch('click',demo.element('choiceApply'),{},'choiceApply');
    assert.equal(await demo.exportedText(),before);
    assert.equal(demo.run('state.dirty.size'),0);
  }
});

test('Official cruise mode 3 and LFA guidance preserve inactive and missing backup fields', async () => {
  const demo = loadDemo({ startup: true });
  await demo.importText('{"CarrotCruiseMode":"2","LfaButtonMode":" 01 ","ParallaxHorn":" True ","Future":{"id":9007199254740993}}');
  const original = await demo.exportedText();
  const cruise = demo.param('CarrotCruiseMode');
  assert.deepEqual([cruise.min, cruise.default, cruise.max, cruise.unit], [0, 0, 3, 1]);
  assert.deepEqual(cruise.related, ['LfaButtonMode', 'ParallaxLaneAssist', 'CarrotCruiseDecel', 'CarrotCruiseAtcDecel']);
  assert.equal(demo.param('ParallaxHorn'), undefined);
  demo.click({ action: 'cat:DRIVING' });
  for (const [group, name, values] of [
    ['CRUISE', 'CarrotCruiseMode', [0, 1, 2, 3]],
    ['BUTTON_PRESET', 'LfaButtonMode', [0, 1, 2]],
  ]) {
    demo.click({ action: 'group:' + group });
    const body = demo.element('screen').innerHTML;
    const descr = demo.param(name).descr;
    assert.ok(body.includes(descr));
    assert.match(descr, /일반 크루즈는 별도/);
    assert.match(descr, /Carrot/);
    assert.deepEqual([...body.matchAll(new RegExp('data-set="' + name + '" data-value="(\\d+)"', 'g'))].map(m => Number(m[1])), values);
    demo.run('back()');
  }
  assert.match(cruise.descr, /부팅 시 꺼짐/);
  assert.match(cruise.descr, /회색.*녹색/);
  assert.match(cruise.descr, /Jetson.*마이크.*USB/);
  assert.deepEqual(demo.param('LfaButtonMode').related, ['CarrotCruiseMode']);
  demo.click({ action: 'deviceInfo' });
  demo.click({ action: 'deviceGroup:Legacy' });
  const legacy = demo.element('screen').innerHTML;
  assert.match(legacy, /data-device-key="ParallaxHorn"/);
  assert.doesNotMatch(legacy, /data-device="ParallaxHorn"/);
  assert.equal(await demo.exportedText(), original);
  demo.click({ set: 'CarrotCruiseMode', value: '3' });
  assert.equal(await demo.exportedText(), original.replace('"CarrotCruiseMode": "2"', '"CarrotCruiseMode": "3"'));
  demo.click({ set: 'LfaButtonMode', value: '2' });
  const edited = await demo.exportedText();
  assert.equal(edited, original.replace('"CarrotCruiseMode": "2"', '"CarrotCruiseMode": "3"').replace('" 01 "', '"2"'));
  assert.equal(await loadDemo({ startup: true, session: demo.session }).exportedText(), edited);
  await demo.importJson({ Extra: false });
  demo.click({ set: 'CarrotCruiseMode', value: '3' });
  assert.deepEqual(await demo.exported(), { Extra: false, CarrotCruiseMode: '3' });
});

test('Legacy web: Official display, limiter and lane assist additions use their own controls and preserve unrelated data', async () => {
  const session = new Map();
  const demo = loadDemo({ startup: true, session });
  const defaults = await demo.exported();
  assert.deepEqual(['ModeLimiterSync', 'ParallaxLaneAssist', 'CarrotUiRenderer', 'CarrotWebMode'].map(k => defaults[k]), ['0', '1', '1', '1']);
  assert.ok(!Object.hasOwn(defaults, 'CarrotResearchMode') && !Object.hasOwn(defaults, 'CarrotCruiseSteeringMode'));
  await demo.importText('{"CarrotWebMode":"0","ParallaxLaneAssist":" True ","ModeLimiterSync":" 00 ","CarrotCruiseSteeringMode":" 02 ","Future":{"token":9007199254740993,"a":[false, null]}}');
  const original = await demo.exportedText();
  for (const [key, group, checked] of [['ModeLimiterSync', 'BUTTON_PRESET', false], ['ParallaxLaneAssist', 'CRUISE', true]]) {
    demo.click({ action: 'cat:DRIVING' });
    demo.click({ action: 'group:' + group });
    const p = demo.param(key);
    const row = demo.card(p);
    assert.ok(demo.element('screen').innerHTML.includes(row));
    assert.ok(row.includes(p.descr));
    if (key === 'ParallaxLaneAssist') assert.match(row, /class="risk">주의/);
    assert.ok(row.includes('aria-checked="' + checked + '"'));
    demo.click({ set: key, value: checked ? '0' : '1' });
  }
  demo.click({ action: 'cat:DISPLAY' });
  demo.click({ action: 'group:DISP_BRIGHT' });
  for (const name of ['CarrotUiRenderer', 'CarrotWebMode']) {
    const row = demo.card(demo.param(name));
    assert.ok(demo.element('screen').innerHTML.includes(row));
    assert.match(row, /1 모던/);
    demo.click({ choice: name });
    assert.match(demo.element('choiceBody').innerHTML, /0 레거시.*1 모던/s);
    demo.click({ choiceValue: '0' });
  }
  const after = await demo.exportedText();
  const delta = original.replace('" True "', '"0"').replace('" 00 "', '"1"').replace(/\n}\n$/, ',\n  "CarrotUiRenderer": "0"\n}\n');
  assert.equal(after, delta);
  assert.equal(await loadDemo({ startup: true, session }).exportedText(), after);
  demo.click({ action: 'deviceInfo' });
  demo.click({ action: 'deviceGroup:Other' });
  assert.match(demo.element('screen').innerHTML, /data-device-key="CarrotCruiseSteeringMode"/);
  assert.doesNotMatch(demo.element('screen').innerHTML, /data-device="CarrotCruiseSteeringMode"/);
});

test('Research consent is never taken from an import or set via a demo backup', async () => {
  const session = new Map();
  const demo = loadDemo({ session, startup: true });
  const name = 'CarrotResearchMode';
  const p = demo.param(name);
  for (const fixture of ['{"Other":false}', '{"CarrotResearchMode":" True ","Other":{"n":9007199254740993}}']) {
    await demo.importText(fixture);
    const before = await demo.exportedText();
    assert.equal(Object.hasOwn(JSON.parse(before), name), fixture.includes(name));
    if (fixture.includes(name)) assert.match(before, /" True ".*9007199254740993/s);
    assert.equal(p, undefined);
    assert.ok(!demo.run('BY_NAME.has("CarrotResearchMode")'));
    assert.equal(demo.run('state.dirty.size'), 0);
    assert.equal(await demo.exportedText(), before);
    const reopened = loadDemo({ session, startup: true });
    assert.equal(await reopened.exportedText(), before);
    assert.equal(reopened.param('NaviLimitDisplay').default,0);
  }
});

test('Legacy web: Tesla and Jetlink updates retain official controls, untouched unknown fields and exact values', async () => {
  const demo = loadDemo({ startup: true });
  const risk = { TeslaSpeedSync: '주의', TeslaDashSpeed: '참고' };
  const tesla = ['TeslaSpeedSync', 'TeslaDashSpeed', 'TeslaWheelHoldAction', 'TeslaStalkHoldAction',
    'TeslaWheelLeftTap', 'TeslaWheelRightTap', 'TeslaWheelLeftHold', 'TeslaWheelRightHold',
    'TeslaStalkHalfTap', 'TeslaStalkFullTap', 'TeslaBlindspotAlert', 'TeslaBlindspotMuteStopped'];
  const base = await demo.exported();
  for (const name of [...tesla, 'JetlinkTransport']) {
    const p = demo.param(name);
    assert.equal(base[name], '0');
    const jetlink = name === 'JetlinkTransport';
    await demo.importText('{"CarrotWebMode":"0","Future": {"raw":9007199254740993}, "Unused":" 01 "}');
    demo.click({ action: jetlink ? 'cat:VEHICLE' : 'cat:DRIVING' });
    demo.click({ action: jetlink ? 'group:VEH_DEVICE' : 'group:TESLA' });
    const row = demo.card(p);
    assert.ok(demo.element('screen').innerHTML.includes(row));
    assert.ok(row.includes(demo.run('esc(BY_NAME.get("' + name + '").descr)')));
    if (risk[name]) assert.ok(row.includes(risk[name]));
    if (p.control === 'toggle') {
      assert.match(row, /aria-checked="false"/);
      demo.click({ set: name, value: '1' });
    } else {
      assert.equal(p.control, 'select');
      demo.click({ choice: name });
      const body = demo.element('choiceBody').innerHTML;
      assert.deepEqual([...body.matchAll(/data-choice-value="(\d+)"/g)].map(m => Number(m[1])), p.options.ko.map((_, i) => i));
      for (const label of p.options.ko) assert.ok(body.includes(label));
      demo.click({ choiceValue: String(p.max) });
    }
    assert.equal(await demo.exportedText(), '{\n  "CarrotWebMode": "0",\n  "Future": {"raw":9007199254740993},\n  "Unused": " 01 ",\n  "' + name + '": "' + p.max + '"\n}\n');
  }
});

test('Modern is the default, switching changes only CarrotWebMode, not the on-road renderer', async () => {
  const session = new Map();
  const demo = loadDemo({ startup: true, session });
  const mode = 'CarrotWebMode';
  const buttons = () => demo.control(demo.param(mode));
  assert.equal(demo.run('modernWeb()'), true);
  assert.match(demo.element('screen').innerHTML, /화면 표시.*openGroup:DISPLAY:DISP_BRIGHT.*밝기·주행화면/s);
  await demo.importText('{"CarrotUiRenderer":" 00 ","VEgoStopping":"50","Future":{"raw":9007199254740993, "a":[1.00,true]},"Obsolete":"True"}');
  const start = await demo.exportedText();
  assert.ok(!Object.hasOwn(JSON.parse(start), mode));
  demo.click({ action: 'openGroup:DISPLAY:DISP_BRIGHT' });
  assert.ok(demo.element('screen').innerHTML.includes(buttons()));
  assert.match(buttons(), /0 레거시.*1 모던/s);
  assert.equal(await demo.exportedText(), start);
  demo.click({ set: mode, value: '0' });
  const legacy = await demo.exportedText();
  assert.equal(legacy, start.replace(/\n}\n$/, ',\n  "CarrotWebMode": "0"\n}\n'));
  assert.match(buttons(), /data-choice="CarrotWebMode".*0 레거시/);
  assert.equal(demo.element('modeName').textContent, '레거시');
  const restored = loadDemo({ session, startup: true });
  assert.match(restored.element('screen').innerHTML, /data-action="cat:DISPLAY"/);
  restored.click({ action: 'cat:DISPLAY' });
  restored.click({ action: 'group:DISP_BRIGHT' });
  restored.click({ choice: mode });
  assert.match(restored.element('choiceBody').innerHTML, /0 레거시.*1 모던/s);
  restored.click({ choiceValue: '1' });
  assert.equal(restored.element('modeName').textContent, '모던');
  const modern = legacy.replace('"CarrotWebMode": "0"', '"CarrotWebMode": "1"');
  assert.equal(await restored.exportedText(), modern);
  assert.equal(await loadDemo({ session, startup:true }).exportedText(), modern);
  await restored.importJson({ CarrotWebMode: 0, CarrotUiRenderer: 1 });
  assert.equal(restored.run('modernWeb()'), false);
  restored.click({ default: mode });
  assert.deepEqual(await restored.exported(), { CarrotWebMode: '1', CarrotUiRenderer: 1 });
  await restored.importJson({ CarrotWebMode: ' 01 ', CarrotUiRenderer: 0 });
  assert.equal(restored.run('modernWeb()'), true);
  assert.deepEqual(await restored.exported(), { CarrotWebMode: ' 01 ', CarrotUiRenderer: 0 });
});

// Independent expectations from the device ValueField, setting-controls and NumberField.
function modernKind(p) {
  if (p.name === 'SoundLanguageSetting') return 'select';
  if (p.options) {
    for (const labels of Object.values(p.options)) {
      if (labels.length > 3 || labels.some(s => s.trim().length > 14) || labels.map(s => s.trim()).join('').length > 28) return 'select';
    }
    return 'segmented';
  }
  if (!p.display_unit && p.unit === 1 && [2, 3, 4].includes(p.max - p.min) && p.default >= p.min) return 'segmented';
  return p.control === 'toggle' || (p.min === 0 && p.max === 1) ? 'toggle' : 'value';
}

test('Modern controls and step sizes agree with the official editor in both unit systems', async () => {
  const demo = loadDemo();
  for (const metric of [true, false]) {
    await demo.importJson({ IsMetric: metric });
    let numeric = 0;
    for (const p of demo.params) {
      const kind = modernKind(p);
      assert.equal(demo.run('settingControlKind(BY_NAME.get('+JSON.stringify(p.name)+'))'), kind, p.name);
      if (kind !== 'value') continue;
      numeric++;
      const min = Math.min(p.min, p.default);
      const miles = p.display_unit === 'distanceM' && Math.max(Math.abs(p.min), Math.abs(p.max)) >= 1609.344;
      const divisor = metric ? 1 : ({speedKph: 1.609344, distanceCm: 30.48, distanceM: miles ? 1609.344 : 0.3048})[p.display_unit] || 1;
      const precision = divisor === 1.609344 ? 2 : divisor === 30.48 ? 4 : miles ? 5 : 3;
      const display = x => divisor === 1 || p.unit_sentinels?.includes(x) ? x : Number((x / divisor).toFixed(precision));
      const step = !metric && miles ? 0.01 : divisor < 1 ? display(1) : 1;
      const steps = EXPECTED_STEPS.filter(x => x === 1 || step * x * 2 <= display(p.max) - display(min));
      const read = () => Number(demo.run('state.backup.' + p.name));
      for (const m of steps) {
        const shown = demo.card(p).match(/data-mult="[^"]+">x(\d+)<\/button>/);
        assert.equal(shown ? Number(shown[1]) : null, steps.length > 1 ? m : null, p.name);
        for (const current of [min, Math.round((p.max+min)/2), p.max]) {
          for (const sign of [-1, 1]) {
            demo.setRaw(p.name, current);
            demo.press(p, sign);
            const next = Math.min(display(p.max), Math.max(display(min), display(current) + sign * m * step));
            let raw = p.unit_sentinels?.includes(next) ? next : Math.round(next * divisor);
            const floor = p.nonzero_min ?? (min === 0 ? p.min : 0);
            if (raw > 0 && raw < floor) raw = current === floor ? 0 : floor;
            assert.equal(read(), raw, p.name + ' x' + m + ' from ' + current + ' sign ' + sign);
          }
        }
        if (steps.length > 1) demo.click({ mult: p.name });
      }
    }
    assert.equal(numeric, 114);
  }
});

test('Web mode changes preserve multipliers and use the correct press behavior, limits and direct input', async () => {
  const demo = loadDemo();
  const p = demo.param('VEgoStopping');
  await demo.importJson({ VEgoStopping:'50' });
  demo.selectStep(p, 5);
  const plus = demo.button({ step: p.name, delta: '5' });
  const event = { pointerId: 1, button: 0, clientX: 5, clientY: 5 };
  demo.dispatch('pointerdown', plus, event);
  demo.advance(1600);
  assert.equal((await demo.exported()).VEgoStopping, '50');
  demo.dispatch('pointerup', plus, event);
  demo.dispatch('click', plus, { ...event, detail: 1 });
  assert.equal((await demo.exported()).VEgoStopping, '55');
  demo.click({ mult: p.name });
  assert.match(demo.card(p), /data-mult="VEgoStopping">x10/);
  demo.direct(p, '51');
  assert.equal((await demo.exported()).VEgoStopping, '51');
  demo.direct(p, '51.5');
  assert.equal((await demo.exported()).VEgoStopping, '51');
  assert.equal(demo.element('choiceOverlay').hidden, false);
  demo.run('closeChoice()');
  demo.selectStep(p, 5);
  demo.click({ set: 'CarrotWebMode', value: '0' });
  demo.press(p, 1);
  assert.equal((await demo.exported()).VEgoStopping, '56');
  demo.selectStep(p, 50);
  demo.click({ choice: 'CarrotWebMode' });
  demo.click({ choiceValue: '1' });
  assert.match(demo.card(p), /data-mult="VEgoStopping">x1/);
  demo.click({ set: 'CarrotWebMode', value: '0' });
  assert.match(demo.card(p), /data-mult="VEgoStopping">x50/);
});

test('Modern and legacy pickers use distinct official document names and retain out-of-catalog car values', async () => {
  const demo = loadDemo();
  const name = 'Ford Escape Hybrid 2020-22';
  const old = 'Ford F-150 Lightning 2022-23';
  assert.equal(demo.run('Object.values(cars()).flat().length'), 341);
  assert.equal(demo.run('cars().Ford.includes("'+old+'")'), false);
  await demo.importJson({ CarSelected3: old, Keep: ' true ' });
  demo.click({ action: 'car' });
  assert.match(demo.element('modalSubtitle').textContent, /목록 밖/);
  const search = demo.element('vehicleSearch');
  search.value = 'Escape Hybrid 2020';
  demo.dispatch('input', search);
  const rows = demo.element('modalList').innerHTML;
  assert.ok(rows.includes(name));
  demo.click({ action: rows.match(/data-action="(vehicle:\d+)"/)[1] });
  assert.equal(demo.element('confirmCarName').textContent, name);
  assert.deepEqual(await demo.exported(), { CarSelected3: old, Keep: ' true ' });
  demo.dispatch('click', demo.element('confirmYes'), {}, 'confirmYes');
  demo.click({ set: 'CarrotWebMode', value: '0' });
  assert.equal(demo.run('Object.values(cars()).flat().length'), 334);
  assert.equal(demo.run('cars().Ford.includes("'+old+'")'), true);
  assert.deepEqual(await demo.exported(), { CarSelected3: name, Keep: ' true ', CarrotWebMode: '0' });
});

test('Modern restore rejects invalid native integers and does not invent a device unit from a malformed flag', async () => {
  const demo = loadDemo();
  const fixture = { IsMetric:null, VEgoStopping:'50.5', CarrotWebMode:'1', Obsolete:' 01 ' };
  await demo.importJson(fixture);
  assert.equal(demo.run('getSettingUnits(BY_NAME.get("AutoGasTokSpeed")).unit'), 'km/h');
  assert.match(demo.card(demo.param('VEgoStopping')), /data-raw-hint/);
  demo.press(demo.param('VEgoStopping'), 1);
  assert.deepEqual(await demo.exported(), fixture);
  demo.direct(demo.param('VEgoStopping'), '51');
  assert.deepEqual(await demo.exported(), { ...fixture, VEgoStopping:'51' });
});

test('Legacy offline compare is read-only until selected, preserves JSON tokens, then restores missing and edited values after reload', async()=>{
 const session=new Map(),d=loadDemo({session,startup:true});
 await d.importText('{"CarrotWebMode":"0","VEgoStopping":" 50 ","CarrotResearchMode":" True ","IsMetric":false,"X":{"a":9007199254740993, "b":1.00},"__proto__":"original"}');
 const original=await d.exportedText();
 d.run('review=compareDocument('+JSON.stringify('{"VEgoStopping":"55","NaviLimitDisplay":"1","CarrotResearchMode":"0","IsMetric":"False","X":23,"constructor":1,"__proto__":{},"SteerRatioRate":99999999}')+',"other")');
 assert.equal(d.run("review.rows.filter(x=>x.status==='change').length"),2);
 assert.equal(d.run("review.rows.filter(x=>x.status==='same').length"),1);
 assert.equal(await d.exportedText(),original);
 assert.throws(()=>d.run("review.selected.add('X');applyReview(review)"));
 assert.equal(await d.exportedText(),original);
 d.run("review.selected=new Set(['VEgoStopping','NaviLimitDisplay']);applyReview(review)");
 const edited=await d.exportedText();
 assert.equal(edited,original.replace('" 50 "',' "55"'.trim()).replace(/\n}\n$/,',\n  "NaviLimitDisplay": "1"\n}\n'));
 assert.throws(()=>d.run("applyReview(review)"));
 const r=loadDemo({session,startup:true});
 assert.equal(await r.exportedText(),edited);
 r.run("review=undoReview(lastRestore,'undo'); review.selected=new Set(['VEgoStopping','NaviLimitDisplay']);applyReview(review)");
 assert.equal(await r.exportedText(),original);
});
test('Only selected differences change. Stale rows and duplicates cannot replace edits',async()=>{
 for(const mode of ['0','1']){
  const d=loadDemo();
  await d.importJson({CarrotWebMode:mode,VEgoStopping:'50',NaviLimitDisplay:'0',Old:false});
  assert.throws(()=>d.run('compareDocument(\'{"VEgoStopping":1,"VEgoStopping":2}\',"file")'));
  d.run("review=compareDocument(JSON.stringify({VEgoStopping:'60',NaviLimitDisplay:'1',Old:23}),'A');review.selected.add('VEgoStopping');applyReview(review)");
  assert.deepEqual(await d.exported(),{CarrotWebMode:mode,VEgoStopping:'60',NaviLimitDisplay:'0',Old:false});
  d.direct(d.param('VEgoStopping'),'61');
  assert.equal(d.run("undoReview(lastRestore,'undo').rows[0].status"),'skip');
  assert.equal(d.run("journal.length"),2);
  const before=await d.exportedText();
  await d.importJson({Other:12});
  assert.equal(d.run("journal.length"),0);
  assert.equal(d.run("lastRestore"),null);
  assert.notEqual(await d.exportedText(),before);
 }
});
test('QR round trip covers official string defaults, typed tokens, checksums and unknown names',async()=>{
 const d=loadDemo();
 const text=await d.exportedText();
 const qr=await d.run('encodeQR(backupJSON())');
 assert.match(qr,/^CQR4:/);
 assert.deepEqual(JSON.parse(await d.run('decodeQR('+JSON.stringify(qr)+')')),JSON.parse(text));
 await assert.rejects(d.run('decodeQR('+JSON.stringify(qr.slice(0,-2)+'ZX')+')'));
 await d.importText('{"Future":{"precise":9007199254740993,"x":1.00},"NaviLimitDisplay":true,"x":" 00 "}');
 const typed=await d.run('encodeQR(backupJSON())');
 assert.match(typed,/^CQR1\./);
 assert.equal(await d.run('decodeQR('+JSON.stringify(typed)+')'),(await d.exportedText()).trim());
});
test('Profile, favorites and baseline never leak into JSON and respect competing writes',async()=>{
 const storage=new Map(),d=loadDemo({storage}),other=loadDemo({storage});
 const before=await d.exportedText();
 d.run("updateLibrary(a=>{a.profiles.push({name:'A',json:profileJSON()});a.favorites.push('NaviLimitDisplay')})");
 assert.throws(()=>other.run("updateLibrary(a=>a.profiles.push({name:'B',json:'{}'}))"));
 assert.equal(d.run("library.profiles.length"),1);
 assert.match(d.run("auditCode()"),/^[a-f0-9]{8}$/);
 assert.equal(await d.exportedText(),before);
 assert.equal(loadDemo({storage}).run("library.favorites[0]"),'NaviLimitDisplay');
});

test('Original tokens remain available for an explicit rollback after two edits and a reload',async()=>{
 const session=new Map(),d=loadDemo({session,startup:true});
 await d.importText('{"VEgoStopping":" 050 ","Unknown":{"x":1.00}}');
 const initial=await d.exportedText();
 d.direct(d.param('VEgoStopping'),'61');d.direct(d.param('VEgoStopping'),'64');
 const reloaded=loadDemo({session,startup:true});
 assert.equal(reloaded.run("originals.get('VEgoStopping')"),'" 050 "');
 reloaded.run("review=undoReview(Array.from(originals,([key,after])=>({key,after,before:tokenOf(key)})),'original');review.selected.add('VEgoStopping');applyReview(review)");
 assert.equal(await reloaded.exportedText(),initial);
 assert.equal(reloaded.run("originals.size"),0);
});
test('All 65 numeric controls with a larger catalog interval use the official metric step of one',async()=>{
 const d=loadDemo();
 const fields=d.params.filter(p=>p.unit>1&&modernKind(p)==='value');
 assert.equal(fields.length,65);
 for(const p of fields)assert.equal(d.run("getSettingUnits(BY_NAME.get("+JSON.stringify(p.name)+")).step"),1,p.name);
});
test('An all-string CQR4 backup keeps unknown named fields and ambiguous-looking values',async()=>{
 const d=loadDemo();
 await d.importText('{"CarrotResearchMode":"  True ","OldKey":"00001","__proto__":"text","VEgoStopping":"50"}');
 const qr=await d.run("encodeQR(backupJSON())");
 assert.match(qr,/^CQR4:/);
 assert.deepEqual(JSON.parse(await d.run('decodeQR('+JSON.stringify(qr)+')')),await d.exported());
});

test('Modern file review requires existing valid menu values. All 25 native fields stay unchanged',async()=>{
 const d=loadDemo();
 const current={VEgoStopping:'50',IsMetric:true,RouteCount:12,CarSelected3:'MOCK',StopDistanceCarrot:'bad',Other:'keep'};
 await d.importJson(current);
 const other={...Object.fromEntries(d.run('[...DEVICE_BY_NAME.keys()]').map(k=>[k,'2'])),VEgoStopping:'55',NaviLimitDisplay:'1',StopDistanceCarrot:'720',Other:'drop'};
 d.run('review=compareDocument('+JSON.stringify(JSON.stringify(other))+',"input")');
 assert.equal(d.run("review.rows.filter(e=>e.reason.includes('모던 선택 복원')).length"),25);
 assert.equal(d.run("review.rows.filter(e=>e.status==='change').map(e=>e.key).join()"),'VEgoStopping');
 assert.throws(()=>d.run("review.selected=new Set(['VEgoStopping','RouteCount']);applyReview(review)"));
 assert.deepEqual(await d.exported(),current);
 d.run("review.selected=new Set(['VEgoStopping']);applyReview(review)");
 assert.deepEqual(await d.exported(),{...current,VEgoStopping:'55'});
 d.run("setParam('NaviLimitDisplay',1);setParam('StopDistanceCarrot',720)");
 assert.deepEqual(await d.exported(),{...current,VEgoStopping:'55',NaviLimitDisplay:'1',StopDistanceCarrot:'720'});
});
test('Wrapped values and metadata keep original tokens across editing, selective restore, reload and undo',async()=>{
 const session=new Map(),d=loadDemo({startup:true,session});
 const raw='{"type":"params_backup","version":1,"metadata":{"number":9007199254740993003},"values":{"X":[true, null, 0.1000],"VEgoStopping":" 50 ","NaviLimitDisplay":"0"}}';
 await d.importText(raw);
 const initial=await d.exportedText();
 assert.equal(d.run('state.backup.VEgoStopping'),' 50 ');
 assert.ok(initial.includes('9007199254740993003')&&initial.includes('[true, null, 0.1000]'));
 d.run("review=compareDocument(JSON.stringify({VEgoStopping:'55',X:42,NaviLimitDisplay:'1'}),'other');review.selected.add('VEgoStopping');applyReview(review)");
 const after=await d.exportedText();
 assert.equal(after,initial.replace('" 50 "','"55"'));
 const r=loadDemo({startup:true,session});
 assert.equal(await r.exportedText(),after);
 r.run("review=undoReview(lastRestore,'undo',true);review.selected.add('VEgoStopping');applyReview(review)");
 assert.equal(await r.exportedText(),initial);
 r.direct(r.param('VEgoStopping'),'60');
 assert.equal(await r.exportedText(),initial.replace('" 50 "','"60"'));
 for(const data of ['{"values":{"VEgoStopping":"40"},"VEgoStopping":"90"}','{"values":{"old":1,"old":2}}','{"values":[]}','{"Unknown":1,"\\u0055nknown":2}']){
  await r.importText(data);
  assert.ok(r.run("!!state.importError"));
  assert.equal(await r.exportedText(),initial.replace('" 50 "','"60"'));
 }
});
test('Modern numeric tokens follow serde integer parsing, direct entry can repair the same number',async()=>{
 const d=loadDemo();
 await d.importText('{"VEgoStopping":"50","NaviLimitDisplay":"0"}');
 for(const raw of ['55.0','55e0','5.5e1','-0','"55.0"']){
  assert.equal(d.run('compareDocument('+JSON.stringify('{"VEgoStopping":'+raw+'}')+',"other").rows[0].status'),'skip',raw);
 }
 await d.importText('{"VEgoStopping":55.0,"NaviLimitDisplay":1e0}');
 assert.equal(d.run("compareDocument('{\"VEgoStopping\":60}', 'b').rows[0].status"),'skip');
 d.click({edit:'VEgoStopping'});
 const input=d.element('choiceNumber');
 input.value='55';d.dispatch('input',input);d.dispatch('click',d.element('choiceApply'),{},'choiceApply');
 assert.equal((await d.exported()).VEgoStopping,'55');
 assert.match(await d.exportedText(), /"NaviLimitDisplay": 1e0/);
});
test('Later edits that return to the same value remain protected on reload',async()=>{
 const session=new Map(),d=loadDemo({startup:true,session});
 await d.importJson({VEgoStopping:'50'});
 d.run("review=compareDocument('{\"VEgoStopping\":55}', 'B');review.selected.add('VEgoStopping');applyReview(review)");
 d.direct(d.param('VEgoStopping'),'60');d.direct(d.param('VEgoStopping'),'55');
 const r=loadDemo({startup:true,session});
 assert.equal(r.run("undoReview(lastRestore,'undo').rows[0].status"),'skip');
 assert.equal(r.run('journal[2].superseded'),true);
 assert.equal((await r.exported()).VEgoStopping,'55');
});
test('Baseline requires compatible vehicle, units, visible keys and gap capability',async()=>{
 const d=loadDemo(),a={VEgoStopping:'50',IsMetric:'1',CarSelected3:'MOCK',LongitudinalPersonalityMax:'3'};
 await d.importJson(a);
 d.run('baseline={json:settingsJSON(),scope:auditScope()}');
 for(const diff of [{IsMetric:'0'},{CarSelected3:'Hyundai Staria 2023'},{NaviLimitDisplay:'1'},{LongitudinalPersonalityMax:4}]){
  await d.importJson({...a,...diff});
  assert.throws(()=>d.run("compareDocument(baseline.json,'base','baseline')"),/설정 구성/);
 }
 await d.importJson({...a,VEgoStopping:'55',Other:'9'});
 assert.equal(d.run("compareDocument(baseline.json,'base','baseline').rows.filter(e=>e.status==='change').length"),1);
});
test('Clear all resets hidden selections while select matches respects the search',async()=>{
 const d=loadDemo();
 d.run("review={selected:new Set(['A','B']),rows:[{key:'A'},{key:'B'}]};$('workFooter').querySelector=()=>({});$('workBody').querySelectorAll=()=>[0,1].map(i=>({dataset:{pick:i},closest:()=>({hidden:i===1})}))");
 await d.run("work('none')");assert.equal(d.run('review.selected.size'),0);
 await d.run("work('all')");assert.equal(d.run("[...review.selected].join()"),'A');
});
test('UI locale follows Tools independently of imported language fields in both modes',async()=>{
 for(const mode of ['0','1']){
 const storage=new Map(),d=loadDemo({storage});
 await d.importJson({CarrotWebMode:mode,LanguageSetting:'en',SoundLanguageSetting:'ko',Unknown:'설정'});
 const raw=await d.exportedText();
 assert.equal(d.run('english'),false);
 d.click({locale:'en'});
 assert.equal(d.run('english'),true);
 assert.match(d.run('renderTools()'),/Import JSON backup/);
 assert.match(d.run('renderSettings()'),/CarrotPilot/);
 assert.equal(d.run("PARAMS.filter(p=>titleOf(p)===p.etitle&&p.edescr&&settingCard(p).includes(esc(p.edescr))).length"),250);
 assert.equal(d.run("DEVICE_BY_NAME.get('LanguageSetting').title"),'Device language');
 assert.equal(d.run("SCHEMA.menu.every(x=>menuLabel(x)===x.en)"),true);
 assert.equal(d.run("PARAMS.filter(p=>p.options).every(p=>p.options.en.every((label,i)=>optionLabel(p,p.min+i)===label))"),true);
 assert.equal((await d.exportedText()),raw);
 assert.equal(loadDemo({storage}).run("english"),true);
 d.click({locale:'ko'});assert.equal(await d.exportedText(),raw);
 assert.match(d.run('renderTools()'),/백업 비교/);
 }
});

test('Legacy QR pairs keep numeric tokens and reject duplicate named keys',async()=>{
 const d=loadDemo();
 const make=s=>{
  const z=require('node:zlib').deflateSync(Buffer.from(s));
  return 'CQR2.'+z.toString('base64url')+'.'+createHash('sha256').update(z).digest('hex').slice(0,12);
 };
 const decode=s=>d.run('decodeQR('+JSON.stringify(make(s))+')');
 for(const s of ['[2,[],{"X":9007199254740993,"VEgoStopping":55.0}]','{"v":2,"d":[],"n":{"X":9007199254740993,"VEgoStopping":55.0}}']){
  const text=await decode(s);
  assert.match(text,/9007199254740993/);assert.match(text,/55\.0/);
  assert.equal(d.run('compareDocument('+JSON.stringify(text)+',"QR").rows.find(e=>e.key==="VEgoStopping").status'),'skip');
 }
 await assert.rejects(decode('[2,[],{"X":"1","X":"2"}]'));
});
test('Gap levels outside the current capability are protected in Modern selective restore',async()=>{
 const d=loadDemo();
 for(const [max,expected] of [['3','skip'],['4','change']]){
  await d.importJson({CruiseGapLevels:'4',LongitudinalPersonalityMax:max});
  assert.equal(d.run("compareDocument('{\"CruiseGapLevels\":\"2\"}','other').rows[0].status"),expected);
  assert.deepEqual(await d.exported(),{CruiseGapLevels:'4',LongitudinalPersonalityMax:max});
 }
});

test('Both modes localize old and new history, failed imports and generated names without changing backup data',async()=>{
 for(const mode of ['0','1']){
  const session=new Map(),storage=new Map(),d=loadDemo({startup:true,session,storage});
  Object.assign(d.element('workspace'),{showModal(){this.open=true;},close(){this.open=false;}});
  d.run("state.backup.CarrotWebMode='"+mode+"'");
  d.run("setParam('LatMpcMotionCost',3);journal[0].source='직접 편집';setParam('LatMpcMotionCost',7,null,'defaults')");
  const raw=await d.exportedText();
  for(const [text,label] of [['[]','JSON object'],['{','JSON syntax'],['{"a":0,"a":1}','Duplicate key']]){
   await d.importText(text,'problem.json');
   assert.match(d.element('backupStatus').innerHTML,/불러오기 실패/);
   d.click({locale:'en'});
   assert.match(d.element('backupStatus').innerHTML,new RegExp(label));
   assert.doesNotMatch(d.element('backupStatus').innerHTML,/[가-힣]/);
   d.run('historyPanel()');
   const history=d.element('workBody').innerHTML;
   assert.match(history,/Manual edit/);
   assert.match(history,/Default/);
   assert.doesNotMatch(history,/[가-힣]/);
   d.run('closeWork(true)');
   assert.equal(await d.exportedText(),raw);
   assert.match(d.downloads.at(-1).name,/_New_demo_/);
   assert.doesNotMatch(d.element('toast').textContent,/[가-힣]/);
   d.click({locale:'ko'});
   assert.match(d.element('backupStatus').innerHTML,/불러오기 실패/);
  }
  const reloaded=loadDemo({startup:true,session,storage});
  reloaded.click({locale:'en'});
  assert.equal(await reloaded.exportedText(),raw);
  assert.equal(reloaded.run("editSourceLabel('기본값')"),'Default');
  assert.equal(reloaded.run("editSourceLabel('restore')"),'Restore');
  const input='{"CarrotWebMode":"'+mode+'","LanguageSetting":"ko","Other":{"원본":9007199254740993}}';
  await reloaded.importText(input,'원본 설정.json');
  const before=await reloaded.exportedText();
  reloaded.click({locale:'ko'});reloaded.click({locale:'en'});
  assert.equal(await reloaded.exportedText(),before);
  assert.match(before,/9007199254740993/);
  assert.match(reloaded.downloads.at(-1).name,/원본_설정/);
 }
});

for(const mode of [1,0]){
 test((mode?'Modern':'Legacy')+' comparison edits only mine and keeps both raw documents independent',async()=>{
  const session=new Map(),d=loadDemo({startup:true,session});
  const mine='{"meta":{"n":9007199254740993},"values":{"CarrotWebMode":"'+mode+'","VEgoStopping":"50","StopDistanceCarrot":"650","NaviLimitDisplay":"0","IsMetric":true,"RouteCount":12,"__proto__":"mine","X":[1.2300,9007199254740993," 0 "]}}';
  const other='{"values":{"VEgoStopping":"65","StopDistanceCarrot":720,"NaviLimitDisplay":" 1 ","RouteCount":555,"X":"no","Foreign":"no","IsMetric":false}}';
  await d.importText(mine);
  const before=await d.exportedText();
  Object.assign(d.element('workspace'),{showModal(){this.open=true;}});
  d.run('showReview(fileReview('+JSON.stringify(other)+',"B.json"))');
  const html=d.element('workBody').innerHTML;
  assert.match(html,/data-mine="0"/);
  assert.match(html,/data-work="copyRow:1"/);
  assert.match(html,/data-work="scale:0"/);
  for(const right of html.matchAll(/class="wc-other">([\s\S]*?)<\/div>/g))assert.doesNotMatch(right[1],/<input|<select|contenteditable/);
  assert.equal(await d.exportedText(),before);
  d.element('workBody').querySelector=selector=>{
   assert.match(selector,/^\[data-row="\d+"\]$/);
   return null;
  };
  d.run("review.selected.add('VEgoStopping');review.selected.add('NaviLimitDisplay');cycleStep('VEgoStopping');cycleStep('VEgoStopping')");
  d.run("stepSetting({dataset:{step:'VEgoStopping',compare:'0',delta:String(selectedStep('VEgoStopping'))},closest(){return null}})");
  assert.equal(d.run("review.selected.has('VEgoStopping')"),false);
  assert.equal(d.run("review.selected.has('NaviLimitDisplay')"),true);
  d.run("editMine({dataset:{mine:'1'},value:'675',defaultValue:'650'})");
  d.run("compareAction('copyRow',2)");
  assert.equal(d.run("review.selected.size"),0);
  assert.equal(d.run("review.json"),other);
  assert.equal(d.run("review.rows[2].status"),'same');
  assert.throws(()=>d.run("compareAction('copyRow',3)"));
  assert.throws(()=>d.run("compareAction('copyRow',4)"));
  assert.throws(()=>d.run("compareAction('copyRow',5)"));
  if(mode)assert.throws(()=>d.run("compareAction('copyRow',6)"));
  const expected=before.replace('"50"','"55"').replace('"650"','"675"').replace('"NaviLimitDisplay": "0"','"NaviLimitDisplay": " 1 "');
  assert.equal(await d.exportedText(),expected);
  assert.equal(await loadDemo({startup:true,session}).exportedText(),expected);
  d.run("compareAction('copyRow',1)");
  assert.equal(await d.exportedText(),expected.replace('"675"','720'));
  d.run("setParam('VEgoStopping',70)");
  assert.throws(()=>d.run("compareAction('copyRow',0)"));
  assert.equal(await d.exportedText(),expected.replace('"675"','720').replace('"55"','"70"'));
 });
}
test('Comparison accepts either file order, refuses stale reads and keeps the working document on rejection',async()=>{
 const d=loadDemo({startup:true});
 Object.assign(d.element('workspace'),{showModal(){this.open=true;}});
 d.run('comparePanel()');
 const left='{"VEgoStopping":"50","X":1.000}',right='{"VEgoStopping":"65","Y":false}';
 const load=(fn,name,s)=>d.run(fn+'({name:"'+name+'",text:async()=>'+JSON.stringify(s)+'})');
 await load('readOther','right.json',right);
 await load('readMine','left.json',left);
 assert.equal(d.run('review.json'),right);
 assert.equal(d.run('review.rows[0].before'),'"50"');
 const before=await d.exportedText();
 await assert.rejects(load('readMine','bad.json','{"A":1,"A":2}'));
 await assert.rejects(load('readOther','bad.json','{'));
 const pending=d.run("let doneRead;readMine({name:'old.json',text:()=>new Promise(resolve=>doneRead=resolve)})");
 await load('readOther','right.json',right);
 d.run("doneRead('{\"VEgoStopping\":70}')");
 await pending;
 assert.equal(await d.exportedText(),before);
 assert.equal(d.run('review.json'),right);
 for(const k of ['RouteCount','LastUpdateRouteCount','UptimeOnroad','UptimeOffroad','LastUpdateUptimeOnroad']){
  assert.equal(d.run('FILE_KEYS.has("'+k+'")'),false);
 }
});


test('Copy all and copy from the right are independent workspace actions',async()=>{
 const d=loadDemo();
 d.element('workText').value='{"A":1}';
 d.run("let copiedText;globalThis.navigator={clipboard:{writeText:async text=>{copiedText=text}}}");
 await d.run("work('copy')");
 assert.equal(d.run('copiedText'),d.element('workText').value);
 await d.importJson({VEgoStopping:'50'});
 d.element('workBody').querySelector=()=>null;
 await d.run(`review=fileReview('{"VEgoStopping":"65"}','other');work('copyRow:0')`);
 assert.deepEqual(await d.exported(),{VEgoStopping:'65'});
 assert.equal(d.run('copiedText'),'{"A":1}');
});

for (const mode of [1,0]) {
 const web=mode?'Modern':'Legacy';
 test(web+' resets out-of-range schema defaults with the official per-mode rule',async()=>{
  const d=loadDemo(),items=d.params.filter(p=>typeof p.default==='number'&&p.default<p.min);
  assert.deepEqual(items.map(p=>p.name).sort(),['CruiseButtonTest1','CruiseButtonTest2','CruiseButtonTest3','SoundVolumeAdjust','SoundVolumeAdjustEngage']);
  const original={CarrotWebMode:String(mode),untouched:' 0 '};
  for(const p of items)original[p.name]=String(p.max);
  await d.importJson(original);
  d.element('workBody').querySelector=()=>null;
  d.run('review=fileReview('+JSON.stringify(JSON.stringify(Object.fromEntries(items.map(p=>[p.name,'0']))))+',"test")');
  d.confirmAnswer(false);
  await d.run("work('resetMine:0')");
  assert.deepEqual(await d.exported(),original);
  d.confirmAnswer(true);
  const expected={...original};
  for(const [i,p] of items.entries()){
   await d.run("work('resetMine:"+i+"')");
   expected[p.name]=String(mode?p.default:p.min);
   assert.deepEqual(await d.exported(),expected);
   assert.equal(d.run('review.rows['+i+'].status'),mode?'same':'change');
  }
 });
 test(web+' file comparison removes a reclassified row, updates counts and shows the copy direction',async()=>{
  const d=loadDemo(),body=d.element('workBody');
  await d.importJson({CarrotWebMode:String(mode),VEgoStopping:'50',Other:'mine'});
  Object.assign(d.element('workspace'),{showModal(){this.open=true;}});
  d.run('showReview(fileReview(\'{"VEgoStopping":"65","Other":"theirs"}\',"B.json"))');
  for(const label of ['서로 다른 값 1','같은 값 0','복사 불가 1','내 파일에만 있음 1','모두 복사 선택','선택 해제','상대 파일로 교체'])assert.ok(body.innerHTML.includes(label),label);
  const tabs=['change','same','skip'].map((t,i)=>({dataset:{work:'filter:'+t},textContent:t+' '+[1,0,1][i]}));
  let removed=0;
  const row={querySelector:()=>null,remove(){removed++}};
  body.querySelector=s=>s==='[data-row="0"]'?row:null;
  body.querySelectorAll=s=>s==='[data-work^="filter:"]'?tabs:[];
  d.run("review.selected.add('VEgoStopping');showReview(review,true)");
  assert.match(body.innerHTML,/내 설정[\s\S]*←[\s\S]*상대 설정[\s\S]*B\.json/);
  await d.run("work('previous')");
  await d.run("work('copyRow:0')");
  assert.equal(removed,1);
  assert.deepEqual(tabs.map(t=>t.textContent),['change 0','same 1','skip 1']);
  assert.equal(d.run('review.selected.size'),0);
  await d.run("work('filter:change')");
  assert.doesNotMatch(body.innerHTML,/data-row="/);
  await d.run("work('filter:same')");
  assert.match(body.innerHTML,/data-row="0"/);
  d.run("editMine({dataset:{mine:'0'},value:'70',defaultValue:'65'})");
  assert.equal(removed,2);
  assert.deepEqual(tabs.map(t=>t.textContent),['change 1','same 0','skip 1']);
  assert.deepEqual(await d.exported(),{CarrotWebMode:String(mode),VEgoStopping:'70',Other:'mine'});
 });
 test(web+' a search cannot hide an invalid edit or silently download it',async()=>{
  const d=loadDemo(),body=d.element('workBody'),search=d.element('workSearch');
  await d.importJson({CarrotWebMode:String(mode),VEgoStopping:'50'});
  d.run('review=fileReview(\'{"VEgoStopping":"65"}\',"B.json")');
  let bad=true,focus=0,reported=0,scrolled=0;
  const row={dataset:{search:'VEgoStopping'},hidden:true,querySelector:()=>bad?input:null};
  const input={closest:()=>row,scrollIntoView:()=>scrolled++,focus:()=>focus++,reportValidity:()=>reported++};
  body.querySelector=s=>s==='input[data-mine]:invalid'&&bad?input:null;
  body.querySelectorAll=s=>s==='[data-row]'?[row]:[];
  search.value='unrelated';
  d.run("filterWorkRows($('workSearch'))");
  assert.equal(row.hidden,false);
  await d.run("work('saveMine')");
  assert.equal(d.downloads.length,0);
  assert.deepEqual([focus,reported,scrolled],[1,1,1]);
  bad=false;
  d.run("filterWorkRows($('workSearch'))");
  assert.equal(row.hidden,true);
  await d.run("work('saveMine')");
  assert.equal(d.downloads.length,1);
 });
}
test('Update failures retranslate without retrying or touching the working backup',async()=>{
 for(const status of [403,404,429,500,200,'offline','invalid','timeout']){
  const d=loadDemo();
  await d.importJson({Unknown:' 01 ',IsMetric:false});
  const before=await d.exportedText();
  d.click({tab:'tools'});
  d.run("let requests=0;fetch=async()=>{requests++;"+(status==='offline'?"throw Error('untranslated network error')":status==='timeout'?"throw Object.assign(Error(),{name:'AbortError'})":status==='invalid'?"return {ok:true,json:()=>{throw new SyntaxError()}}":"return {ok:"+(status===200)+",status:"+status+",json:async()=>({tag_name:'bad'})}")+"}");
  await d.run('checkForUpdate(true)');
  const ko=d.run('updateState.status');
  assert.match(ko,/[가-힣]/);
  d.click({locale:'en'});
  const en=d.run('updateState.status');
  assert.doesNotMatch(en,/[가-힣]/);
  assert.match(en,/Update check failed/);
  assert.ok(d.element('screen').innerHTML.includes(en));
  d.click({locale:'ko'});
  assert.equal(d.run('updateState.status'),ko);
  assert.equal(d.run('requests'),1);
  assert.equal(await d.exportedText(),before);
 }
});

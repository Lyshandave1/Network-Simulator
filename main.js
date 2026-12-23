/**
 * NetworkSim — main.js
 * Advanced Topology Simulator Logic
 */

'use strict';

// ── Configuration ───────────────────────────────────────────────────
const DEVICE_TYPES = {
  server:   { label: 'Server',       icon: '\uf233', color: '#a78bfa', size: 52 },
  router:   { label: 'Router',       icon: '\uf6ff', color: '#38bdf8', size: 48 },
  switch:   { label: 'Switch',       icon: '\uf796', color: '#06b6d4', size: 44 },
  pc:       { label: 'PC',           icon: '\uf109', color: '#4ade80', size: 42 },
  ap:       { label: 'Access Point', icon: '\uf1eb', color: '#fbbf24', size: 44 },
  firewall: { label: 'Firewall',     icon: '\uf3ed', color: '#f43f5e', size: 48 },
  cloud:    { label: 'Cloud',        icon: '\uf0c2', color: '#60a5fa', size: 52 },
  modem:    { label: 'Modem',        icon: '\uf519', color: '#f59e0b', size: 44 },
  printer:  { label: 'Printer',      icon: '\uf02f', color: '#94a3b8', size: 42 },
  phone:    { label: 'IP Phone',     icon: '\uf095', color: '#22d3ee', size: 42 },
};

const TYPE_MAP = {
  server: 'server', router: 'router', switch: 'switch',
  pc: 'pc', accesspoint: 'ap', firewall: 'firewall',
  cloud: 'cloud', modem: 'modem', printer: 'printer', phone: 'phone',
};

const CABLE_TYPES = {
  straight:  { label: 'Straight-Through', color: '#38bdf8', dash: [] },
  crossover: { label: 'Cross-Over',       color: '#fb923c', dash: [6, 4] },
  fiber:     { label: 'Fiber Optic',      color: '#facc15', dash: [] },
  serial:    { label: 'Serial',           color: '#f43f5e', dash: [] },
  console:   { label: 'Console',          color: '#22d3ee', dash: [3, 3] },
  coaxial:   { label: 'Coaxial',          color: '#a78bfa', dash: [8, 3] },
};

// ── State Management ────────────────────────────────────────────────
let state = {
  devices: [],
  connections: [],
  packets: [],
  isSimulating: false,
  mode: 'select', // 'select', 'link', 'inspect', 'ping'
  cableType: 'straight',
  selectedDevice: null,
  linkSource: null,
  pingSource: null,
  draggedDevice: null,
  dragOffset: { x: 0, y: 0 },
  isPanning: false,
  panStart: { x: 0, y: 0 },
  mousePos: { x: 0, y: 0 },
  canvasSize: { w: 0, h: 0 },
  zoom: 1,
  offset: { x: 0, y: 0 }
};

const canvas = document.getElementById('networkCanvas');
const ctx = canvas.getContext('2d');
const deviceCountEl = document.getElementById('deviceCount');
const connectionCountEl = document.getElementById('connectionCount');
const propertiesPanel = document.getElementById('propertiesPanel');
const consoleLogs = document.getElementById('consoleLogs');
const consoleInput = document.getElementById('consoleInput');
const consolePrompt = document.getElementById('consolePrompt');
const consoleDeviceBadge = document.getElementById('consoleDeviceBadge');

// ── CLI State (Cisco IOS-style) ─────────────────────────────────────
let cli = {
  deviceId: null,
  mode: 'user', // 'user' | 'priv' | 'config' | 'config-if'
  iface: null,
  history: [],
  historyIdx: -1
};

// ── Initialization ──────────────────────────────────────────────────
function init() {
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();
  
  setupInteractionListeners();
  setupToolbarListeners();
  setupPropertyListeners();
  setupMobileMenu();
  setupConsole();
  
  // Initial draw
  addSampleTopology(true);
  requestAnimationFrame(animLoop);
}

function resizeCanvas() {
  const rect = canvas.parentElement.getBoundingClientRect();
  canvas.width = rect.width * window.devicePixelRatio;
  canvas.height = rect.height * window.devicePixelRatio;
  canvas.style.width = `${rect.width}px`;
  canvas.style.height = `${rect.height}px`;
  state.canvasSize = { w: rect.width, h: rect.height };
}

// ── Event Listeners ─────────────────────────────────────────────────
function setupInteractionListeners() {
  document.querySelectorAll('.component').forEach(comp => {
    comp.addEventListener('dragstart', (e) => {
      e.dataTransfer.setData('deviceType', comp.dataset.type);
    });
    
    comp.addEventListener('click', () => {
      if (window.innerWidth <= 768) {
        addDevice(TYPE_MAP[comp.dataset.type], state.canvasSize.w / 2, state.canvasSize.h / 2);
        showNotification(`${comp.dataset.type.toUpperCase()} added`);
      }
    });
  });

  canvas.addEventListener('dragover', (e) => e.preventDefault());
  canvas.addEventListener('drop', (e) => {
    e.preventDefault();
    const typeKey = e.dataTransfer.getData('deviceType');
    const type = TYPE_MAP[typeKey];
    if (!type) return;
    
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left - state.offset.x) / state.zoom;
    const y = (e.clientY - rect.top - state.offset.y) / state.zoom;
    addDevice(type, x, y);
  });

  canvas.addEventListener('mousedown', handlePointerDown);
  canvas.addEventListener('mousemove', handlePointerMove);
  canvas.addEventListener('mouseup', handlePointerUp);
  canvas.addEventListener('dblclick', handleDoubleClick);
  canvas.addEventListener('wheel', handleWheel, { passive: false });

  canvas.addEventListener('touchstart', (e) => { handlePointerDown(e.touches[0]); e.preventDefault(); }, { passive: false });
  canvas.addEventListener('touchmove', (e) => { handlePointerMove(e.touches[0]); e.preventDefault(); }, { passive: false });
  canvas.addEventListener('touchend', (e) => { handlePointerUp(); e.preventDefault(); }, { passive: false });
}

function setupToolbarListeners() {
  document.getElementById('simulateBtn')?.addEventListener('click', toggleSimulation);
  document.getElementById('linkBtn')?.addEventListener('click', () => setMode('link'));
  document.getElementById('cableType')?.addEventListener('change', (e) => { state.cableType = e.target.value; });
  document.getElementById('pingBtn')?.addEventListener('click', () => setMode('ping'));
  document.getElementById('inspectBtn')?.addEventListener('click', () => setMode('inspect'));
  document.getElementById('saveBtn')?.addEventListener('click', saveTopology);
  document.getElementById('loadBtn')?.addEventListener('click', loadTopology);
  document.getElementById('sampleBtn')?.addEventListener('click', addSampleTopology);
  document.getElementById('clearBtn')?.addEventListener('click', clearCanvas);
  
  document.getElementById('zoomIn')?.addEventListener('click', () => { state.zoom = Math.min(2, state.zoom + 0.1); });
  document.getElementById('zoomOut')?.addEventListener('click', () => { state.zoom = Math.max(0.5, state.zoom - 0.1); });
  document.getElementById('resetView')?.addEventListener('click', () => { state.zoom = 1; state.offset = {x:0, y:0}; });
}

function setupPropertyListeners() {
  document.getElementById('closeProperties').addEventListener('click', closeProperties);
  document.getElementById('saveProperties').addEventListener('click', saveNodeProperties);
  document.getElementById('addRule')?.addEventListener('click', () => {
    if (!state.selectedDevice) return;
    if (!Array.isArray(state.selectedDevice.acl)) state.selectedDevice.acl = [];
    state.selectedDevice.acl.push({ action: 'permit', text: 'any -> any' });
    renderAclList(state.selectedDevice);
  });
  
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.add('hidden'));
      btn.classList.add('active');
      document.getElementById(`${btn.dataset.tab}Tab`).classList.remove('hidden');
    });
  });
}

function setupConsole() {
  document.getElementById('clearConsole').addEventListener('click', () => {
    consoleLogs.innerHTML = '';
  });

  const consoleBox = document.getElementById('networkConsole');
  const consoleHeader = consoleBox.querySelector('.console-header');
  let isDraggingCli = false;
  let cliDragOffset = { x: 0, y: 0 };

  consoleHeader.addEventListener('mousedown', (e) => {
    if (e.target.closest('button')) return;
    const rect = consoleBox.getBoundingClientRect();
    const parentRect = consoleBox.parentElement.getBoundingClientRect();
    consoleBox.style.left = `${rect.left - parentRect.left}px`;
    consoleBox.style.top = `${rect.top - parentRect.top}px`;
    consoleBox.style.bottom = 'auto';
    consoleBox.style.right = 'auto';
    isDraggingCli = true;
    cliDragOffset = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    e.preventDefault();
  });

  window.addEventListener('mousemove', (e) => {
    if (!isDraggingCli) return;
    const parentRect = consoleBox.parentElement.getBoundingClientRect();
    let nx = e.clientX - parentRect.left - cliDragOffset.x;
    let ny = e.clientY - parentRect.top - cliDragOffset.y;
    nx = Math.max(0, Math.min(parentRect.width - consoleBox.offsetWidth, nx));
    ny = Math.max(0, Math.min(parentRect.height - consoleBox.offsetHeight, ny));
    consoleBox.style.left = `${nx}px`;
    consoleBox.style.top = `${ny}px`;
  });

  window.addEventListener('mouseup', () => { isDraggingCli = false; });

  consoleBox.addEventListener('click', (e) => {
    if (e.target.tagName !== 'BUTTON' && e.target.tagName !== 'I') {
      consoleInput.focus();
    }
  });

  consoleInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const cmd = consoleInput.value;
      consoleInput.value = '';
      if (cmd.trim()) {
        cli.history.unshift(cmd);
        cli.historyIdx = -1;
      }
      executeCliCommand(cmd);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (cli.historyIdx < cli.history.length - 1) {
        cli.historyIdx++;
        consoleInput.value = cli.history[cli.historyIdx];
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (cli.historyIdx > 0) {
        cli.historyIdx--;
        consoleInput.value = cli.history[cli.historyIdx];
      } else {
        cli.historyIdx = -1;
        consoleInput.value = '';
      }
    }
  });

  attachCliToDefaultDevice();
}

function getCliDevice() {
  let d = state.devices.find(dev => dev.id === cli.deviceId);
  if (!d) {
    d = state.devices.find(dev => dev.type === 'router') || state.devices[0] || null;
    if (d) cli.deviceId = d.id;
  }
  return d;
}

function attachCliToDevice(device) {
  if (!device) return;
  if (cli.deviceId !== device.id) {
    cli.deviceId = device.id;
    cli.mode = 'user';
    cli.iface = null;
  }
  ensureDeviceInterfaces(device);
  updateCliPrompt();
}

function attachCliToDefaultDevice() {
  const def = state.devices.find(d => d.type === 'router') || state.devices[0];
  if (def) {
    cli.deviceId = def.id;
    ensureDeviceInterfaces(def);
  }
  updateCliPrompt();
}

function ensureDeviceInterfaces(device) {
  if (!device.interfaces) {
    if (device.type === 'switch') {
      device.interfaces = {
        'vlan1': { ip: device.ip, mask: device.subnet || '255.255.255.0', status: 'up' },
        'fastethernet0/1': { ip: 'unassigned', mask: '', status: 'up' },
        'fastethernet0/2': { ip: 'unassigned', mask: '', status: 'down' }
      };
    } else {
      device.interfaces = {
        'gigabitethernet0/0': { ip: device.ip, mask: device.subnet || '255.255.255.0', status: 'up' },
        'gigabitethernet0/1': { ip: 'unassigned', mask: '', status: 'down' }
      };
    }
  }
}

function getCliHostname(device) {
  return (device ? device.name : 'Device').replace(/\s+/g, '-');
}

function updateCliPrompt() {
  const d = getCliDevice();
  const host = getCliHostname(d);
  let suffix = '>';
  if (cli.mode === 'priv') suffix = '#';
  else if (cli.mode === 'config') suffix = '(config)#';
  else if (cli.mode === 'config-if') suffix = '(config-if)#';
  consolePrompt.textContent = `${host}${suffix}`;
  consoleDeviceBadge.textContent = d ? d.name : 'No Device';
}

function addCliLine(text, type = 'cmd') {
  const entry = document.createElement('div');
  entry.className = `log-entry ${type}`;
  entry.textContent = text;
  consoleLogs.appendChild(entry);
  consoleLogs.scrollTop = consoleLogs.scrollHeight;
}

function normalizeIface(raw) {
  const s = raw.toLowerCase().replace(/\s+/g, '');
  if (s.startsWith('g0/0') || s.startsWith('gi0/0') || s === 'gigabitethernet0/0') return 'gigabitethernet0/0';
  if (s.startsWith('g0/1') || s.startsWith('gi0/1') || s === 'gigabitethernet0/1') return 'gigabitethernet0/1';
  if (s.startsWith('fa0/1') || s.startsWith('f0/1') || s === 'fastethernet0/1') return 'fastethernet0/1';
  if (s.startsWith('fa0/2') || s.startsWith('f0/2') || s === 'fastethernet0/2') return 'fastethernet0/2';
  if (s.startsWith('vl1') || s === 'vlan1') return 'vlan1';
  return s;
}

function executeCliCommand(raw) {
  const device = getCliDevice();
  const promptText = consolePrompt.textContent;
  const trimmed = raw.trim();
  addCliLine(`${promptText} ${raw}`, 'cmd');
  if (!trimmed) return;
  if (!device) {
    addCliLine('% No device selected. Add or click a node on the canvas.', 'error');
    return;
  }
  ensureDeviceInterfaces(device);

  const lower = trimmed.toLowerCase();
  const parts = trimmed.split(/\s+/);

  if (lower === 'clear' || lower === 'cls' || lower === 'cl') {
    consoleLogs.innerHTML = '';
    return;
  }

  if (lower === '?' || lower === 'help' || lower === 'h') {
    if (cli.mode === 'user') {
      addCliLine('User EXEC commands:\n  enable (en)           Turn on privileged commands\n  show ip int br        Show interface summary\n  show version          Display device info\n  ping <ip>             Send ICMP echo\n  clear                 Clear screen\n  exit                  Exit session', 'info');
    } else if (cli.mode === 'priv') {
      addCliLine('Privileged EXEC commands:\n  conf t                Enter configuration mode\n  show run              Show running configuration\n  show ip int br        Show interface summary\n  ping <ip>             Send ICMP echo\n  write memory (wr)     Save configuration\n  disable               Return to user mode\n  clear                 Clear screen', 'info');
    } else if (cli.mode === 'config') {
      addCliLine('Global config commands:\n  hostname <name>       Set device hostname\n  interface <if>        Select interface (g0/0, g0/1, fa0/1, vlan1)\n  exit / end            Leave config mode', 'info');
    } else if (cli.mode === 'config-if') {
      addCliLine('Interface config commands:\n  ip address <ip> <mask>         Set IP & subnet\n  switchport mode access         Set access mode\n  switchport port-security       Enable port security\n  sw port-sec max <n>            Set max MAC count\n  sw port-sec mac sticky         Enable sticky MAC\n  sw port-sec vio <shut|res|pro> Violation mode\n  no shutdown / shutdown         Toggle interface\n  exit / end                     Leave interface mode', 'info');
    }
    return;
  }

  // Ping (allowed in user & priv)
  if ((cli.mode === 'user' || cli.mode === 'priv') && lower.startsWith('ping ')) {
    const targetIp = parts[1];
    const dest = state.devices.find(d => d.ip === targetIp);
    if (!dest) {
      addCliLine(`% Destination ${targetIp} not found in topology.`, 'error');
    } else {
      runPingTest(device, dest);
    }
    return;
  }

  // Show Port Security
  if ((cli.mode === 'user' || cli.mode === 'priv') && (lower === 'show port-security' || lower === 'sh port-sec' || lower === 'sh port-security')) {
    const lines = ['Port              MaxAddr  Violation  Sticky  Status'];
    let found = false;
    Object.entries(device.interfaces).forEach(([ifName, cfg]) => {
      if (cfg.portSecurity) {
        found = true;
        const ps = cfg.portSecurity;
        const col1 = ifName.padEnd(17, ' ');
        const col2 = String(ps.max || 1).padEnd(8, ' ');
        const col3 = (ps.violation || 'shutdown').padEnd(10, ' ');
        const col4 = (ps.sticky ? 'yes' : 'no').padEnd(7, ' ');
        lines.push(`${col1} ${col2} ${col3} ${col4} enabled`);
      }
    });
    if (!found) {
      addCliLine('% No interfaces have port-security enabled.', 'info');
    } else {
      addCliLine(lines.join('\n'), 'info');
    }
    return;
  }

  // Show IP Interface Brief
  if ((cli.mode === 'user' || cli.mode === 'priv') && (lower === 'show ip interface brief' || lower === 'sh ip int br' || lower === 'show ip int br' || lower === 'sh ip int b' || lower === 'sh ip i b')) {
    const lines = ['Interface              IP-Address      OK? Status'];
    Object.entries(device.interfaces).forEach(([ifName, cfg]) => {
      const col1 = ifName.padEnd(22, ' ');
      const col2 = (cfg.ip || 'unassigned').padEnd(15, ' ');
      const status = cfg.status === 'up' ? 'up/up' : 'admin down';
      lines.push(`${col1} ${col2} YES ${status}`);
    });
    addCliLine(lines.join('\n'), 'info');
    return;
  }

  // Show Version
  if ((cli.mode === 'user' || cli.mode === 'priv') && (lower === 'show version' || lower === 'sh ver' || lower === 'show ver' || lower === 'sh v')) {
    addCliLine(`NetworkSim IOS Software, ${DEVICE_TYPES[device.type].label}\nHostname: ${device.name}\nIP: ${device.ip} / ${device.subnet}\nUptime: 99.9%`, 'info');
    return;
  }

  // User EXEC
  if (cli.mode === 'user') {
    if (lower === 'enable' || lower === 'ena' || lower === 'en') {
      cli.mode = 'priv';
      updateCliPrompt();
    } else if (lower === 'configure terminal' || lower === 'configure term' || lower === 'config t' || lower === 'conf t' || lower === 'con t') {
      addCliLine(`% Enter privileged mode first: type 'en' (enable)`, 'warning');
    } else if (lower === 'exit' || lower === 'ex') {
      addCliLine('Session closed.', 'warning');
    } else {
      addCliLine(`% Invalid input detected: '${trimmed}'. Type ? for help.`, 'error');
    }
    return;
  }

  // Privileged EXEC
  if (cli.mode === 'priv') {
    if (lower === 'configure terminal' || lower === 'configure term' || lower === 'conf t' || lower === 'con t') {
      cli.mode = 'config';
      addCliLine('Enter configuration commands, one per line. End with end.', 'info');
      updateCliPrompt();
    } else if (lower === 'show running-config' || lower === 'show run' || lower === 'sh run' || lower === 'sh r') {
      let out = `!\nhostname ${getCliHostname(device)}\n!`;
      Object.entries(device.interfaces).forEach(([ifName, cfg]) => {
        out += `\ninterface ${ifName}`;
        if (cfg.ip && cfg.ip !== 'unassigned') out += `\n ip address ${cfg.ip} ${cfg.mask}`;
        if (cfg.mode === 'access') out += `\n switchport mode access`;
        if (cfg.portSecurity) {
          out += `\n switchport port-security`;
          if (cfg.portSecurity.max) out += `\n switchport port-security maximum ${cfg.portSecurity.max}`;
          if (cfg.portSecurity.sticky) out += `\n switchport port-security mac-address sticky`;
          if (cfg.portSecurity.mac) out += `\n switchport port-security mac-address ${cfg.portSecurity.mac}`;
          if (cfg.portSecurity.violation) out += `\n switchport port-security violation ${cfg.portSecurity.violation}`;
        }
        out += `\n ${cfg.status === 'up' ? 'no shutdown' : 'shutdown'}\n!`;
      });
      out += '\nend';
      addCliLine(out, 'info');
    } else if (lower === 'write memory' || lower === 'write' || lower === 'wr' || lower === 'w' || lower === 'copy r s' || lower === 'copy run start' || lower === 'copy running-config startup-config') {
      saveTopology();
      addCliLine('[OK] Configuration saved.', 'success');
    } else if (lower === 'disable' || lower === 'dis' || lower === 'exit' || lower === 'ex') {
      cli.mode = 'user';
      updateCliPrompt();
    } else {
      addCliLine(`% Invalid input detected: '${trimmed}'. Type ? for help.`, 'error');
    }
    return;
  }

  // Global Config
  if (cli.mode === 'config') {
    if (lower === 'exit' || lower === 'ex' || lower === 'end') {
      cli.mode = 'priv';
      updateCliPrompt();
    } else if ((lower.startsWith('hostname ') || lower.startsWith('host ')) && parts[1]) {
      device.name = parts.slice(1).join(' ');
      addCliLine(`Hostname changed to ${device.name}.`, 'success');
      updateCliPrompt();
    } else if ((lower.startsWith('interface ') || lower.startsWith('inter ') || lower.startsWith('int ')) && parts[1]) {
      const ifName = normalizeIface(parts.slice(1).join(' '));
      if (!device.interfaces[ifName]) {
        device.interfaces[ifName] = { ip: 'unassigned', mask: '255.255.255.0', status: 'down' };
      }
      cli.iface = ifName;
      cli.mode = 'config-if';
      updateCliPrompt();
    } else {
      addCliLine(`% Invalid config command: '${trimmed}'. Type ? for help.`, 'error');
    }
    return;
  }

  // Interface Config
  if (cli.mode === 'config-if') {
    const cfg = device.interfaces[cli.iface];
    if (lower === 'exit' || lower === 'ex') {
      cli.mode = 'config';
      cli.iface = null;
      updateCliPrompt();
    } else if (lower === 'end') {
      cli.mode = 'priv';
      cli.iface = null;
      updateCliPrompt();
    } else if ((lower.startsWith('ip address ') || lower.startsWith('ip addr ') || lower.startsWith('ip add ')) && parts.length >= 4) {
      const ip = parts[2];
      const mask = parts[3];
      cfg.ip = ip;
      cfg.mask = mask;
      device.ip = ip;
      device.subnet = mask;
      addCliLine(`% ${cli.iface} set to ${ip} ${mask}`, 'success');
    } else if (lower.startsWith('switchport mode access') || lower === 'sw mode acc' || lower === 'sw mo ac') {
      cfg.mode = 'access';
      addCliLine(`% ${cli.iface} set to access mode.`, 'success');
    } else if (lower === 'switchport port-security' || lower === 'sw port-sec' || lower === 'sw port-security') {
      if (!cfg.portSecurity) cfg.portSecurity = { max: 1, violation: 'shutdown', sticky: false };
      addCliLine(`% Port security enabled on ${cli.iface}.`, 'success');
    } else if (lower.startsWith('switchport port-security max') || lower.startsWith('sw port-sec max')) {
      const maxVal = parseInt(parts[parts.length - 1], 10);
      if (!cfg.portSecurity) cfg.portSecurity = { max: 1, violation: 'shutdown', sticky: false };
      if (!isNaN(maxVal) && maxVal > 0) {
        cfg.portSecurity.max = maxVal;
        addCliLine(`% Port security max MAC set to ${maxVal} on ${cli.iface}.`, 'success');
      } else {
        addCliLine(`% Invalid maximum value.`, 'error');
      }
    } else if (lower.includes('port-security mac') || lower.includes('port-sec mac')) {
      if (!cfg.portSecurity) cfg.portSecurity = { max: 1, violation: 'shutdown', sticky: false };
      if (lower.includes('sticky')) {
        cfg.portSecurity.sticky = true;
        addCliLine(`% Sticky MAC enabled on ${cli.iface}.`, 'success');
      } else {
        const mac = parts[parts.length - 1];
        cfg.portSecurity.mac = mac;
        addCliLine(`% Static MAC ${mac} added on ${cli.iface}.`, 'success');
      }
    } else if (lower.includes('port-security vio') || lower.includes('port-sec vio')) {
      if (!cfg.portSecurity) cfg.portSecurity = { max: 1, violation: 'shutdown', sticky: false };
      const v = parts[parts.length - 1].toLowerCase();
      const mode = v.startsWith('pro') ? 'protect' : (v.startsWith('res') ? 'restrict' : 'shutdown');
      cfg.portSecurity.violation = mode;
      addCliLine(`% Violation mode set to ${mode} on ${cli.iface}.`, 'success');
    } else if (lower === 'no shutdown' || lower === 'no shut' || lower === 'no sh') {
      cfg.status = 'up';
      addCliLine(`%LINEPROTO-5-UPDOWN: Interface ${cli.iface}, changed state to up`, 'success');
    } else if (lower === 'shutdown' || lower === 'shut' || lower === 'sh') {
      cfg.status = 'down';
      addCliLine(`%LINEPROTO-5-UPDOWN: Interface ${cli.iface}, changed state to administratively down`, 'warning');
    } else {
      addCliLine(`% Invalid interface command: '${trimmed}'. Type ? for help.`, 'error');
    }
  }
}

// ── Interaction Handlers ───────────────────────────────────────────
function handlePointerDown(e) {
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX || e.pageX) - rect.left;
  const y = (e.clientY || e.pageY) - rect.top;

  const clickedDevice = findDeviceAt(x, y);

  if (state.mode === 'link') {
    if (clickedDevice) {
      if (!state.linkSource) {
        state.linkSource = clickedDevice;
        addLog(`Linking from ${clickedDevice.name}...`, 'info');
      } else if (state.linkSource.id !== clickedDevice.id) {
        addConnection(state.linkSource.id, clickedDevice.id);
        state.linkSource = null;
      }
    } else {
      state.linkSource = null;
    }
    return;
  }

  if (state.mode === 'ping') {
    if (clickedDevice) {
      if (!state.pingSource) {
        state.pingSource = clickedDevice;
        addLog(`Select destination for Ping from ${clickedDevice.name}...`, 'info');
      } else {
        runPingTest(state.pingSource, clickedDevice);
        state.pingSource = null;
      }
    }
    return;
  }

  if (state.mode === 'inspect') {
    if (clickedDevice) openProperties(clickedDevice);
    else closeProperties();
    return;
  }

  if (clickedDevice) {
    state.draggedDevice = clickedDevice;
    state.dragOffset = { x: (x - state.offset.x)/state.zoom - clickedDevice.x, y: (y - state.offset.y)/state.zoom - clickedDevice.y };
    state.selectedDevice = clickedDevice;
    attachCliToDevice(clickedDevice);
    openProperties(clickedDevice);
  } else {
    state.selectedDevice = null;
    state.isPanning = true;
    state.panStart = { x: x - state.offset.x, y: y - state.offset.y };
  }
}

function handlePointerMove(e) {
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX || e.pageX) - rect.left;
  const y = (e.clientY || e.pageY) - rect.top;
  state.mousePos = { x: (x - state.offset.x) / state.zoom, y: (y - state.offset.y) / state.zoom };

  if (state.draggedDevice) {
    state.draggedDevice.x = state.mousePos.x - state.dragOffset.x;
    state.draggedDevice.y = state.mousePos.y - state.dragOffset.y;
  } else if (state.isPanning) {
    state.offset.x = x - state.panStart.x;
    state.offset.y = y - state.panStart.y;
  }
  
  canvas.style.cursor = state.isPanning ? 'grabbing' : (findDeviceAt(x, y) ? 'pointer' : (['link','ping'].includes(state.mode) ? 'crosshair' : 'grab'));
}

function handlePointerUp() { state.draggedDevice = null; state.isPanning = false; }

function handleWheel(e) {
  if (!e.ctrlKey) return;
  e.preventDefault();
  const rect = canvas.getBoundingClientRect();
  const mx = e.clientX - rect.left;
  const my = e.clientY - rect.top;
  const oldZoom = state.zoom;
  const factor = e.deltaY < 0 ? 1.1 : 0.9;
  const newZoom = Math.min(3, Math.max(0.3, oldZoom * factor));
  state.offset.x = mx - (mx - state.offset.x) * (newZoom / oldZoom);
  state.offset.y = my - (my - state.offset.y) * (newZoom / oldZoom);
  state.zoom = newZoom;
}

function handleDoubleClick(e) {
  closeProperties();
}

// ── Core Actions ───────────────────────────────────────────────────
function addDevice(type, x, y) {
  const device = {
    id: Date.now() + Math.random(),
    type: type,
    x: x,
    y: y,
    name: `${DEVICE_TYPES[type].label} ${state.devices.filter(d => d.type === type).length + 1}`,
    ip: `192.168.1.${10 + state.devices.length}`,
    subnet: '255.255.255.0',
    encrypt: false
  };
  state.devices.push(device);
  updateStats();
  addLog(`New ${type} node added at ${device.ip}`, 'info');
}

function deleteDevice(id) {
    state.devices = state.devices.filter(d => d.id !== id);
    state.connections = state.connections.filter(c => c[0] !== id && c[1] !== id);
    state.packets = state.packets.filter(p => p.from !== id && p.to !== id);
    if (state.selectedDevice?.id === id) closeProperties();
    updateStats();
}

function getAutoCableType(d1, d2) {
  if (!d1 || !d2) return 'straight';
  const a = d1.type;
  const b = d2.type;
  const pair = [a, b].sort().join('-');

  if (pair === 'cloud-modem') return 'coaxial';
  if (a === 'cloud' || b === 'cloud' || a === 'modem' || b === 'modem') {
    if (a === 'router' || b === 'router' || a === 'firewall' || b === 'firewall') return 'serial';
    return 'straight';
  }
  if (a === b) return 'crossover';
  if (pair === 'pc-router' || pair === 'router-server' || pair === 'firewall-router' || pair === 'firewall-pc' || pair === 'firewall-server') {
    return 'crossover';
  }
  return 'straight';
}

const MAX_PORTS = {
  pc: 1,
  printer: 1,
  phone: 1,
  modem: 1,
  ap: 1,
  server: 2,
  router: 3,
  firewall: 3,
  cloud: 4,
  switch: 24,
};

function getUsedPorts(deviceId) {
  return state.connections.filter(c => c[0] === deviceId || c[1] === deviceId).length;
}

const ALLOWED_LINKS = {
  printer:  ['switch'],
  phone:    ['switch'],
  ap:       ['switch'],
  cloud:    ['modem', 'router', 'firewall'],
  modem:    ['cloud', 'router', 'firewall'],
  pc:       ['switch', 'router', 'firewall', 'pc'],
  server:   ['switch', 'router', 'firewall', 'server'],
  switch:   ['switch', 'router', 'firewall', 'pc', 'server', 'ap', 'printer', 'phone'],
  router:   ['router', 'switch', 'firewall', 'pc', 'server', 'cloud', 'modem'],
  firewall: ['firewall', 'router', 'switch', 'pc', 'server', 'cloud', 'modem'],
};

function isValidConnection(d1, d2) {
  const ok1 = (ALLOWED_LINKS[d1.type] || []).includes(d2.type);
  const ok2 = (ALLOWED_LINKS[d2.type] || []).includes(d1.type);
  return ok1 && ok2;
}

function addConnection(id1, id2) {
  const exists = state.connections.some(c => (c[0] === id1 && c[1] === id2) || (c[0] === id2 && c[1] === id1));
  if (exists) return;

  const d1 = state.devices.find(d => d.id === id1);
  const d2 = state.devices.find(d => d.id === id2);
  if (!d1 || !d2) return;

  if (!isValidConnection(d1, d2)) {
    const msg = `Cannot connect ${DEVICE_TYPES[d1.type].label} directly to ${DEVICE_TYPES[d2.type].label}.`;
    addLog(msg, 'error');
    showNotification(msg, 'error');
    return;
  }

  const max1 = MAX_PORTS[d1.type] ?? 4;
  const max2 = MAX_PORTS[d2.type] ?? 4;
  if (getUsedPorts(id1) >= max1) {
    const msg = `No free ports on ${d1.name} (max ${max1}).`;
    addLog(msg, 'error');
    showNotification(msg, 'error');
    return;
  }
  if (getUsedPorts(id2) >= max2) {
    const msg = `No free ports on ${d2.name} (max ${max2}).`;
    addLog(msg, 'error');
    showNotification(msg, 'error');
    return;
  }

  const autoType = getAutoCableType(d1, d2);
  state.connections.push([id1, id2, autoType]);
  updateStats();
  const ct = CABLE_TYPES[autoType] || CABLE_TYPES.straight;
  addLog(`${ct.label} cable connected (${d1.name} ↔ ${d2.name}).`, 'success');
}

function setMode(mode) {
  state.mode = state.mode === mode ? 'select' : mode;
  state.linkSource = null;
  state.pingSource = null;
  
  document.querySelectorAll('.tool-btn, .cable-btn').forEach(b => b.classList.remove('active'));
  if (state.mode !== 'select' && document.getElementById(`${state.mode}Btn`)) {
    document.getElementById(`${state.mode}Btn`).classList.add('active');
  }
}

function runPingTest(src, dest) {
  addLog(`Pinging ${dest.ip} from ${src.ip} with 32 bytes of data:`, 'info');
  
  const path = findPath(src.id, dest.id);
  if (path) {
    setTimeout(() => {
      animatePing(path);
      addLog(`Reply from ${dest.ip}: bytes=32 time<1ms TTL=64`, 'success');
    }, 500);
  } else {
    addLog(`Request timed out. Destination ${dest.ip} unreachable.`, 'error');
  }
}

function findPath(startId, endId) {
  let queue = [[startId]];
  let visited = new Set([startId]);

  while (queue.length > 0) {
    let path = queue.shift();
    let node = path[path.length - 1];

    if (node === endId) return path;

    for (let conn of state.connections) {
      let next = conn[0] === node ? conn[1] : (conn[1] === node ? conn[0] : null);
      if (next && !visited.has(next)) {
        visited.add(next);
        queue.push([...path, next]);
      }
    }
  }
  return null;
}

function animatePing(path) {
  for (let i = 0; i < path.length - 1; i++) {
    setTimeout(() => {
      state.packets.push({
        from: path[i],
        to: path[i+1],
        progress: 0,
        color: '#38bdf8',
        type: 'ICMP'
      });
    }, i * 300);
  }
}

function addLog(msg, type = 'info') {
  const entry = document.createElement('div');
  entry.className = `log-entry ${type}`;
  const time = new Date().toLocaleTimeString([], { hour12: false });
  entry.innerHTML = `<span style="color: var(--text-dim)">[${time}]</span> ${msg}`;
  consoleLogs.appendChild(entry);
  consoleLogs.scrollTop = consoleLogs.scrollHeight;
}

// ── Properties Logic ────────────────────────────────────────────────
function openProperties(device) {
  state.selectedDevice = device;
  document.getElementById('nodeName').value = device.name;
  document.getElementById('nodeIP').value = device.ip;
  document.getElementById('nodeSubnet').value = device.subnet;
  document.getElementById('nodeEncrypt').checked = device.encrypt || false;
  
  document.getElementById('firewallSection').classList.toggle('hidden', device.type !== 'firewall');
  if (device.type === 'firewall') {
    if (!Array.isArray(device.acl)) device.acl = [];
    renderAclList(device);
  }
  
  propertiesPanel.classList.add('open');
}

function renderAclList(device) {
  const list = document.getElementById('aclList');
  if (!list) return;
  list.innerHTML = '';
  (device.acl || []).forEach((rule, idx) => {
    const row = document.createElement('div');
    row.className = 'acl-rule';
    const sel = document.createElement('select');
    sel.className = 'acl-action';
    ['permit', 'deny'].forEach(act => {
      const opt = document.createElement('option');
      opt.value = act;
      opt.textContent = act.toUpperCase();
      if (rule.action === act) opt.selected = true;
      sel.appendChild(opt);
    });
    sel.addEventListener('change', () => { rule.action = sel.value; });

    const inp = document.createElement('input');
    inp.type = 'text';
    inp.className = 'acl-input';
    inp.value = rule.text || '';
    inp.placeholder = 'src -> dst';
    inp.addEventListener('input', () => { rule.text = inp.value; });

    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'acl-del';
    del.innerHTML = '<i class="fas fa-times"></i>';
    del.addEventListener('click', () => {
      device.acl.splice(idx, 1);
      renderAclList(device);
    });

    row.append(sel, inp, del);
    list.appendChild(row);
  });
}

function closeProperties() {
  propertiesPanel.classList.remove('open');
  state.selectedDevice = null;
}

function saveNodeProperties() {
  if (!state.selectedDevice) return;
  
  state.selectedDevice.name = document.getElementById('nodeName').value.trim();
  state.selectedDevice.ip = document.getElementById('nodeIP').value.trim();
  state.selectedDevice.subnet = document.getElementById('nodeSubnet').value.trim();
  state.selectedDevice.encrypt = document.getElementById('nodeEncrypt').checked;
  
  addLog(`Configuration updated for ${state.selectedDevice.name}`, 'success');
  updateCliPrompt();
  closeProperties();
}

// ── Rendering ──────────────────────────────────────────────────────
function animLoop() {
  draw();
  if (state.isSimulating && state.connections.length > 0) {
    if (Math.random() < 0.05) spawnPacket();
  }
  requestAnimationFrame(animLoop);
}

function draw() {
  ctx.save();
  ctx.setTransform(window.devicePixelRatio, 0, 0, window.devicePixelRatio, 0, 0);
  ctx.clearRect(0, 0, state.canvasSize.w, state.canvasSize.h);
  ctx.translate(state.offset.x, state.offset.y);
  ctx.scale(state.zoom, state.zoom);

  drawGrid();
  drawConnections();
  drawPackets();
  drawDevices();
  drawPortLabels();
  
  ctx.restore();
}

function drawGrid() {
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.02)';
  ctx.lineWidth = 1;
  const step = 60;
  const startX = -state.offset.x / state.zoom;
  const startY = -state.offset.y / state.zoom;
  const endX = startX + state.canvasSize.w / state.zoom;
  const endY = startY + state.canvasSize.h / state.zoom;

  for (let x = Math.floor(startX / step) * step; x < endX; x += step) {
    ctx.beginPath(); ctx.moveTo(x, startY); ctx.lineTo(x, endY); ctx.stroke();
  }
  for (let y = Math.floor(startY / step) * step; y < endY; y += step) {
    ctx.beginPath(); ctx.moveTo(startX, y); ctx.lineTo(endX, y); ctx.stroke();
  }
}

function getPortLabel(device, portIndex) {
  if (device.type === 'router' || device.type === 'firewall') return `Gi0/${portIndex}`;
  if (device.type === 'switch') return `Fa0/${portIndex + 1}`;
  if (device.type === 'ap') return `Wlan${portIndex}`;
  return `eth${portIndex}`;
}

function drawConnections() {
  state.connections.forEach(([aId, bId, cableKey]) => {
    const d1 = state.devices.find(d => d.id === aId);
    const d2 = state.devices.find(d => d.id === bId);
    if (!d1 || !d2) return;
    const cable = CABLE_TYPES[cableKey] || CABLE_TYPES.straight;

    ctx.save();
    ctx.setLineDash(cable.dash);
    ctx.beginPath();
    ctx.moveTo(d1.x, d1.y);
    ctx.lineTo(d2.x, d2.y);
    ctx.strokeStyle = cable.color;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  });

  if (state.mode === 'link' && state.linkSource) {
    const cable = CABLE_TYPES[state.cableType] || CABLE_TYPES.straight;
    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(state.linkSource.x, state.linkSource.y);
    ctx.lineTo(state.mousePos.x, state.mousePos.y);
    ctx.strokeStyle = cable.color;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
}

function drawPortLabels() {
  const portCounters = {};
  const mx = state.mousePos.x;
  const my = state.mousePos.y;
  const showAll = state.zoom >= 1.35;

  state.connections.forEach(([aId, bId]) => {
    const d1 = state.devices.find(d => d.id === aId);
    const d2 = state.devices.find(d => d.id === bId);
    if (!d1 || !d2) return;

    const p1 = portCounters[aId] || 0;
    const p2 = portCounters[bId] || 0;
    portCounters[aId] = p1 + 1;
    portCounters[bId] = p2 + 1;

    const dx = d2.x - d1.x;
    const dy = d2.y - d1.y;
    const len = Math.hypot(dx, dy);
    if (len <= 60) return;

    const ux = dx / len;
    const uy = dy / len;

    // Push downward-facing labels past the node's name/IP text so nothing overlaps
    const extra1 = uy > 0.5 ? 24 : 0;
    const extra2 = -uy > 0.5 ? 24 : 0;
    const r1 = DEVICE_TYPES[d1.type].size / 2 + 18 + extra1;
    const r2 = DEVICE_TYPES[d2.type].size / 2 + 18 + extra2;

    const lx1 = d1.x + ux * r1;
    const ly1 = d1.y + uy * r1;
    const lx2 = d2.x - ux * r2;
    const ly2 = d2.y - uy * r2;

    const near1 = showAll || Math.hypot(mx - d1.x, my - d1.y) < 95 || Math.hypot(mx - lx1, my - ly1) < 40;
    const near2 = showAll || Math.hypot(mx - d2.x, my - d2.y) < 95 || Math.hypot(mx - lx2, my - ly2) < 40;

    ctx.font = '700 11px "JetBrains Mono"';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (near1) {
      const label1 = getPortLabel(d1, p1);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(lx1 - 21, ly1 - 9, 42, 18);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 1;
      ctx.strokeRect(lx1 - 21, ly1 - 9, 42, 18);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText(label1, lx1, ly1);
    }

    if (near2) {
      const label2 = getPortLabel(d2, p2);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(lx2 - 21, ly2 - 9, 42, 18);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 1;
      ctx.strokeRect(lx2 - 21, ly2 - 9, 42, 18);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText(label2, lx2, ly2);
    }
  });
}

function drawPackets() {
  for (let i = state.packets.length - 1; i >= 0; i--) {
    const pk = state.packets[i];
    const d1 = state.devices.find(d => d.id === pk.from);
    const d2 = state.devices.find(d => d.id === pk.to);
    if (!d1 || !d2) { state.packets.splice(i, 1); continue; }

    pk.progress += 0.02;
    if (pk.progress >= 1) { state.packets.splice(i, 1); continue; }

    const x = d1.x + (d2.x - d1.x) * pk.progress;
    const y = d1.y + (d2.y - d1.y) * pk.progress;

    ctx.fillStyle = pk.color;
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawDevices() {
  state.devices.forEach(device => {
    const type = DEVICE_TYPES[device.type];
    const isSelected = state.selectedDevice?.id === device.id;
    const isSpecial = [state.linkSource?.id, state.pingSource?.id].includes(device.id);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
    ctx.strokeStyle = (isSelected || isSpecial) ? '#fff' : type.color;
    ctx.lineWidth = (isSelected || isSpecial) ? 3 : 2;
    
    ctx.beginPath();
    ctx.arc(device.x, device.y, type.size / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = (isSelected || isSpecial) ? '#fff' : type.color;
    ctx.font = `900 ${type.size * 0.45}px "Font Awesome 6 Free"`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(type.icon, device.x, device.y);

    ctx.fillStyle = '#ffffff';
    ctx.font = '600 13px "Inter"';
    ctx.fillText(device.name, device.x, device.y + type.size/2 + 19);
    
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 11px "JetBrains Mono"';
    ctx.fillText(device.ip, device.x, device.y + type.size/2 + 34);
  });
}

// ── Global Actions ─────────────────────────────────────────────────
function toggleSimulation() {
  state.isSimulating = !state.isSimulating;
  const btn = document.getElementById('simulateBtn');
  btn.innerHTML = state.isSimulating ? '<i class="fas fa-stop"></i> <span>Stop</span>' : '<i class="fas fa-play"></i> <span>Simulate</span>';
  btn.classList.toggle('danger', state.isSimulating);
  addLog(state.isSimulating ? 'Simulation traffic active.' : 'Simulation traffic paused.', state.isSimulating ? 'info' : 'warning');
}

function spawnPacket() {
  const conn = state.connections[Math.floor(Math.random() * state.connections.length)];
  state.packets.push({
    from: conn[0], to: conn[1], progress: 0,
    color: ['#38bdf8','#a78bfa','#4ade80'][Math.floor(Math.random()*3)]
  });
}

function clearCanvas(silent = false) {
  state.devices = []; state.connections = []; state.packets = [];
  state.isSimulating = false; state.selectedDevice = null;
  updateStats();
  if (!silent) addLog('Topology reset.', 'warning');
}

function saveTopology() {
  localStorage.setItem('network_topology', JSON.stringify({ devices: state.devices, connections: state.connections }));
  showNotification('Topology saved');
  addLog('Topology configuration exported to local storage.', 'success');
}

function loadTopology() {
  const data = JSON.parse(localStorage.getItem('network_topology'));
  if (data) {
    state.devices = data.devices; state.connections = data.connections;
    updateStats();
    showNotification('Topology loaded');
    addLog('Restored topology from local storage.', 'success');
  }
}

function addSampleTopology(silent = false) {
  clearCanvas(silent);
  const cx = state.canvasSize.w / 2;
  const cy = state.canvasSize.h / 2;
  const samples = [
    { id: 1, type: 'firewall', x: cx, y: cy-180, name: 'Boundary FW', ip: '10.0.0.1', subnet: '255.255.255.0' },
    { id: 2, type: 'router', x: cx, y: cy-80, name: 'Core RT', ip: '192.168.1.1', subnet: '255.255.255.0' },
    { id: 3, type: 'switch', x: cx-150, y: cy+50, name: 'Access SW-A', ip: '192.168.1.2', subnet: '255.255.255.0' },
    { id: 4, type: 'switch', x: cx+150, y: cy+50, name: 'Access SW-B', ip: '192.168.1.3', subnet: '255.255.255.0' },
    { id: 5, type: 'pc', x: cx-220, y: cy+180, name: 'Admin PC', ip: '192.168.1.10', subnet: '255.255.255.0' },
    { id: 6, type: 'server', x: cx+220, y: cy+180, name: 'DB Server', ip: '192.168.1.50', subnet: '255.255.255.0' }
  ];
  state.devices = samples;
  state.connections = [[1,2], [2,3], [2,4], [3,5], [4,6]];
  updateStats();
  attachCliToDefaultDevice();
  if (!silent) addLog('Standard Enterprise Topology deployed.', 'info');
}

function updateStats() {
  deviceCountEl.textContent = state.devices.length;
  connectionCountEl.textContent = state.connections.length;
}

function findDeviceAt(x, y) {
  const adjX = (x - state.offset.x) / state.zoom;
  const adjY = (y - state.offset.y) / state.zoom;
  return state.devices.find(d => Math.hypot(d.x - adjX, d.y - adjY) < DEVICE_TYPES[d.type].size / 2 + 10);
}

function showNotification(msg, type='info') {
  const container = document.getElementById('notificationContainer');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<i class="fas fa-info-circle"></i><span>${msg}</span>`;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}

function setupMobileMenu() {
  const toggle = document.getElementById('menuToggle');
  const sidebar = document.querySelector('.sidebar');
  if (toggle) {
    toggle.addEventListener('click', () => {
      sidebar.classList.toggle('open');
      toggle.querySelector('i').className = sidebar.classList.contains('open') ? 'fas fa-times' : 'fas fa-bars';
    });
  }
}

init();

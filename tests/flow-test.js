// Tests for PipelineFlowView (Sankey Flow Diagram)
const fs = require('fs');
const path = require('path');
const { ROOT, check, section, finish, loadChain, walkTree } = require('./helpers');

const synthContacts = Array.from({ length: 30 }, function (_, i) {
  const statuses = ['not_contacted', 'messaged', 'replied', 'referred'];
  return { id: i + 1, name: 'Flow Person ' + (i + 1), role: 'Engineer', company: 'Acme',
    tier: (i % 3) + 1, status: statuses[i % 4], history: [] };
});
const state = { contacts: synthContacts, targets: [] };

let api;
try {
  api = loadChain([
    'js/crm-data.js',
    'js/crm-icons.js',
    'js/crm-flow.js'
  ], '{ PipelineFlowView }');
} catch (e) {
  check('crm-flow.js loads in the sandbox', false, e.message);
  finish('flow-test');
}

section('PipelineFlowView Component');
check('PipelineFlowView is a function', typeof api.PipelineFlowView === 'function');

let out = null, err = null;
try {
  out = api.PipelineFlowView({
    contacts: state.contacts,
    targets: state.targets || [],
    onOpenDossier: function () {}
  });
} catch (e) {
  err = e;
}

check('renders without throwing', !err, err ? err.message : '');
check('returns a valid element tree', !!out && typeof out === 'object', out ? out.type : '');

const tree = walkTree(out);
check('built virtual DOM tree with nodes', tree.nodes.length > 50, 'nodeCount=' + tree.nodes.length);

// Verify headers are present in strings
const stringsJoined = tree.strings.join(' ');
check('contains stage 1 header', stringsJoined.indexOf('SOURCING POOL') !== -1);
check('contains stage 2 header', stringsJoined.indexOf('TARGET PERSONAS') !== -1);
check('contains stage 3 header', stringsJoined.indexOf('OUTREACH LIFECYCLE') !== -1);
check('contains stage 4 header', stringsJoined.indexOf('CONVERSIONS') !== -1);

// Verify KPI metric badges rendered
check('contains pool metric label', stringsJoined.indexOf('Sourced Pool') !== -1);
check('contains seniority ratio label', stringsJoined.indexOf('T1/T2 Seniority') !== -1);
check('contains active in-flight label', stringsJoined.indexOf('Active In-Flight') !== -1);

section('Dynamic Data Reactivity & Edge Cases');
// Test with empty contacts list
let emptyOut = null, emptyErr = null;
try {
  emptyOut = api.PipelineFlowView({
    contacts: [],
    targets: [],
    onOpenDossier: function () {}
  });
} catch (e) {
  emptyErr = e;
}
check('empty contacts list renders cleanly without throwing', !emptyErr, emptyErr ? emptyErr.message : '');
const emptyTree = walkTree(emptyOut);
const emptyJoined = emptyTree.strings.join(' ');
check('empty state displays 0 Contacts', emptyJoined.indexOf('0 Contacts') !== -1);
check('empty state contains no NaN artifacts', emptyJoined.indexOf('NaN') === -1);

// Test with a synthetic contact subset to verify dynamic metric recomputation
const mockContacts = [
  { id: 1, name: 'Alice HR', tier: 1, status: 'replied', touchCount: 1 },
  { id: 2, name: 'Bob Lead', tier: 2, status: 'uncontacted', touchCount: 0 }
];
let mockOut = null, mockErr = null;
try {
  mockOut = api.PipelineFlowView({
    contacts: mockContacts,
    targets: [],
    onOpenDossier: function () {}
  });
} catch (e) {
  mockErr = e;
}
check('synthetic dynamic update renders cleanly', !mockErr);
const mockTree = walkTree(mockOut);
const mockJoined = mockTree.strings.join(' ');
check('dynamic recalculation displays exact 2 Contacts pool', mockJoined.indexOf('2 Contacts') !== -1);
check('dynamic recalculation displays 100% T1/T2 ratio', mockJoined.indexOf('100%') !== -1);

section('Filter State Persistence via sessionStorage');
const storageMap = {};
global.sessionStorage = {
  getItem: function (k) { return storageMap[k] || null; },
  setItem: function (k, v) { storageMap[k] = String(v); }
};

// Simulate user having persisted 'tier1' from a previous session
storageMap['crm_flow_active_filter'] = 'tier1';
let persistedOut = null, persistedErr = null;
try {
  persistedOut = api.PipelineFlowView({
    contacts: [
      { id: 1, name: 'T1 Lead', tier: 1, status: 'replied' },
      { id: 2, name: 'T2 Peer', tier: 2, status: 'messaged' }
    ],
    targets: [],
    onOpenDossier: function () {}
  });
} catch (e) {
  persistedErr = e;
}
check('persisted filter renders cleanly without throwing', !persistedErr);
const persistedTree = walkTree(persistedOut);
const persistedJoined = persistedTree.strings.join(' ');
check('persisted filter correctly isolates 1 Contact for Tier 1', persistedJoined.indexOf('1 Contacts') !== -1);

section('Drawer Solid Surface, Scroll Isolation, and Fullscreen Esc/Sync');
(function () {
  const files = ['js/crm-data.js', 'js/crm-icons.js', 'js/crm-flow.js'].map(
    f => fs.readFileSync(path.join(ROOT, f), 'utf8')
  ).join('\n');

  const harness = `
    var _hooks = [], _cursor = 0, _effects = [], _cleanups = [];
    var _winListeners = {}, _docListeners = {}, _elListeners = {};
    var _containerEl = {
      addEventListener: function (ev, fn) {
        if (!_elListeners[ev]) _elListeners[ev] = [];
        _elListeners[ev].push(fn);
      },
      removeEventListener: function (ev, fn) {
        _elListeners[ev] = (_elListeners[ev] || []).filter(function (f) { return f !== fn; });
      },
      getBoundingClientRect: function () { return { left: 0, top: 0, width: 1000, height: 600 }; }
    };
    var _wrapperEl = { requestFullscreen: function () { document.fullscreenElement = _wrapperEl; } };
    var React = {
      createElement: function (type, props) {
        return { type: type, props: props || {}, children: [].slice.call(arguments, 2) };
      },
      useState: function (init) {
        var i = _cursor++;
        if (!(i in _hooks)) _hooks[i] = typeof init === 'function' ? init() : init;
        return [_hooks[i], function (v) { _hooks[i] = typeof v === 'function' ? v(_hooks[i]) : v; }];
      },
      useEffect: function (fn) { _effects.push(fn); },
      useMemo: function (fn) { return fn(); },
      useCallback: function (fn) { return fn; },
      useRef: function (v) {
        var i = _cursor++;
        if (!(i in _hooks)) _hooks[i] = { current: v };
        return _hooks[i];
      }
    };
    var S = React.useState, E = React.useEffect, M = React.useMemo, U = React.useRef, C = React.useCallback;
    var h = React.createElement;
    function ls(k, d) { return d; }
    function ss(k, v) {}
    var localStorage = { getItem: function () { return null; }, setItem: function () {} };
    var sessionStorage = { getItem: function () { return null; }, setItem: function () {} };
    var window = {
      open: function () {},
      addEventListener: function (ev, fn) {
        if (!_winListeners[ev]) _winListeners[ev] = [];
        _winListeners[ev].push(fn);
      },
      removeEventListener: function (ev, fn) {
        _winListeners[ev] = (_winListeners[ev] || []).filter(function (f) { return f !== fn; });
      }
    };
    var document = {
      fullscreenElement: null,
      exitFullscreen: function () { document.fullscreenElement = null; },
      addEventListener: function (ev, fn) {
        if (!_docListeners[ev]) _docListeners[ev] = [];
        _docListeners[ev].push(fn);
      },
      removeEventListener: function (ev, fn) {
        _docListeners[ev] = (_docListeners[ev] || []).filter(function (f) { return f !== fn; });
      }
    };
  `;

  const scoped = new Function(harness + files + '\n;return { PipelineFlowView: PipelineFlowView, _reset: function () { _cursor = 0; _effects.length = 0; }, _runEffects: function () { _cleanups.forEach(function (c) { if (typeof c === "function") c(); }); _cleanups = []; _effects.forEach(function (f) { _cleanups.push(f()); }); }, _attachRefs: function (tree) { if (tree && tree.props && tree.props.ref) tree.props.ref.current = _wrapperEl; }, _setContainerRef: function (elRef) { elRef.current = _containerEl; }, _emitWin: function (ev, e) { (_winListeners[ev] || []).slice().forEach(function (f) { f(e); }); }, _emitDoc: function (ev, e) { (_docListeners[ev] || []).slice().forEach(function (f) { f(e); }); }, _emitWheel: function (e) { (_elListeners.wheel || []).slice().forEach(function (f) { f(e); }); }, _doc: document };')();

  function render() {
    scoped._reset();
    const out = scoped.PipelineFlowView({ contacts: mockContacts, targets: [], onOpenDossier: function () {} });
    scoped._attachRefs(out);
    const t = walkTree(out);
    const canvasDiv = t.nodes.find(n => n.type === 'div' && n.props && n.props.ref && n.props.onPointerDown);
    if (canvasDiv) scoped._setContainerRef(canvasDiv.props.ref);
    scoped._runEffects();
    return t;
  }

  let t = render();
  // Enter fullscreen via Fullscreen button
  const fsBtn = t.nodes.find(n => n.type === 'button' && n.props && n.props.title === 'Fullscreen Viewport');
  fsBtn.props.onClick();
  t = render();
  check('enters fullscreen mode', t.nodes.some(n => n.type === 'button' && n.props && n.props.title === 'Exit Fullscreen (Esc)'));

  // Pin a node to open the right drawer
  const poolNode = t.nodes.find(n => n.type === 'g' && n.props && typeof n.props.onClick === 'function' && n.props.className === 'cursor-pointer');
  poolNode.props.onClick({ stopPropagation: function () {} });
  t = render();
  const drawer = t.nodes.find(n => n.type === 'aside');
  check('right drawer renders when node clicked', !!drawer);
  check('drawer has no backdrop-blur glass tint', drawer && drawer.props.className.indexOf('backdrop-blur') === -1 && drawer.props.className.indexOf('bg-surface-900 ') !== -1);

  // Wheel over [data-no-pan] drawer in fullscreen should NOT call preventDefault / zoom
  let preventedDrawerWheel = false;
  scoped._emitWheel({
    deltaY: 120,
    ctrlKey: false,
    clientX: 900,
    clientY: 200,
    target: { nodeType: 1, closest: function (sel) { return sel === '[data-no-pan]' ? {} : null; } },
    preventDefault: function () { preventedDrawerWheel = true; }
  });
  check('wheel over drawer does not zoom background Flow', !preventedDrawerWheel);

  // Wheel over SVG canvas in fullscreen DOES zoom
  let preventedCanvasWheel = false;
  scoped._emitWheel({
    deltaY: 120,
    ctrlKey: false,
    clientX: 400,
    clientY: 300,
    target: { nodeType: 1, closest: function () { return null; } },
    preventDefault: function () { preventedCanvasWheel = true; }
  });
  check('wheel over SVG canvas in fullscreen still zooms', preventedCanvasWheel);

  // Esc #1 closes drawer first while staying fullscreen
  scoped._emitWin('keydown', { key: 'Escape', preventDefault: function () {} });
  t = render();
  check('first Esc closes drawer', !t.nodes.some(n => n.type === 'aside'));
  check('still in fullscreen after closing drawer', t.nodes.some(n => n.type === 'button' && n.props && n.props.title === 'Exit Fullscreen (Esc)'));

  // Esc #2 exits fullscreen
  scoped._emitWin('keydown', { key: 'Escape', preventDefault: function () {} });
  t = render();
  check('second Esc exits fullscreen', t.nodes.some(n => n.type === 'button' && n.props && n.props.title === 'Fullscreen Viewport'));

  // Re-enter fullscreen and simulate native browser Esc -> fullscreenchange with null fullscreenElement
  t.nodes.find(n => n.type === 'button' && n.props && n.props.title === 'Fullscreen Viewport').props.onClick();
  t = render();
  scoped._doc.fullscreenElement = null;
  scoped._emitDoc('fullscreenchange', {});
  t = render();
  check('fullscreenchange syncs state when browser exits fullscreen', t.nodes.some(n => n.type === 'button' && n.props && n.props.title === 'Fullscreen Viewport'));

  // Clicking a contact in the drawer during fullscreen exits fullscreen so Dossier is visible
  let openedDossier = null;
  function renderWithDossier() {
    scoped._reset();
    const out = scoped.PipelineFlowView({
      contacts: mockContacts,
      targets: [],
      onOpenDossier: function (c) { openedDossier = c; }
    });
    scoped._attachRefs(out);
    const tree = walkTree(out);
    const canvasDiv = tree.nodes.find(n => n.type === 'div' && n.props && n.props.ref && n.props.onPointerDown);
    if (canvasDiv) scoped._setContainerRef(canvasDiv.props.ref);
    scoped._runEffects();
    return tree;
  }
  t = renderWithDossier();
  t.nodes.find(n => n.type === 'button' && n.props && n.props.title === 'Fullscreen Viewport').props.onClick();
  t = renderWithDossier();
  t.nodes.find(n => n.type === 'g' && n.props && typeof n.props.onClick === 'function' && n.props.className === 'cursor-pointer').props.onClick({ stopPropagation: function () {} });
  t = renderWithDossier();
  const drawerCard = t.nodes.find(n => n.type === 'div' && n.props && typeof n.props.onClick === 'function' && typeof n.props.className === 'string' && n.props.className.indexOf('cursor-pointer group') !== -1);
  drawerCard.props.onClick();
  t = renderWithDossier();
  check('clicking drawer contact in fullscreen opens dossier and exits fullscreen', !!openedDossier && t.nodes.some(n => n.type === 'button' && n.props && n.props.title === 'Fullscreen Viewport'));
})();

finish('flow-test');

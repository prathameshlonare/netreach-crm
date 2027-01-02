// ==========================================================
// NETWORKING CRM — PIPELINE FLOW (HIERARCHICAL SANKEY ENGINE)
// Native SVG-based interactive flow visualizer.
// Zero external dependencies. Zero AI-slop aesthetic.
// Follows the ledger tokens in css/theme.css (light ground, ink labels).
// ==========================================================

var C = (typeof React !== "undefined" && React.useCallback) ? React.useCallback : function (fn) { return fn; };

// Layout Constants for Virtual SVG Coordinates
var FLOW_SVG_W = 1260;
var FLOW_PAD_TOP = 80;
var FLOW_PAD_BOTTOM = 60;
var FLOW_NODE_W = 16;
var FLOW_NODE_GAP = 24;
var FLOW_MIN_NODE_H = 26;

// X Coordinate Anchors for 4 Columns
var FLOW_X_POOL = 70;
var FLOW_X_TIER = 350;
var FLOW_X_STAGE = 680;
var FLOW_X_OUTCOME = 1010;

// Color Palette — Rich Jewel-Toned Editorial Sankey (saturated, non-pastel)
var FLOW_COLORS = {
  pool: '#2563eb',          // Royal Cobalt (Outreach Pool)
  tier1: '#be123c',         // Deep Crimson (Decision Makers)
  tier2: '#4338ca',         // Deep Indigo (Senior SRE / Leads)
  tier3: '#0369a1',         // Ocean Blue (Peers & Cloud Eng)
  uncontacted: '#64748b',   // Slate (Uncontacted)
  touch1: '#0284c7',        // Sapphire (Messaged)
  touch2: '#d97706',        // Rich Marigold (Bump / Follow-up Due)
  engaged: '#059669',       // Deep Emerald (Replied / Active Dialogue)
  closed_unresp: '#475569', // Charcoal Slate (Closed without reply)
  interview: '#0891b2',     // Deep Cyan-Teal (Interview Loop / Won)
  referred: '#7c3aed',      // Royal Violet (Referred / Applied)
  active_dialogue: '#0d9488', // Rich Teal (Replied, in conversation)
  awaiting: '#d97706',      // Rich Marigold (Awaiting response)
  backlog: '#64748b',       // Slate (In Backlog)
  archived: '#475569'       // Charcoal Slate (Archived after 2 touches)
};

// Helper: Cubic Bézier Ribbon Path
function flowRibbonPath(x1, yT1, yB1, x2, yT2, yB2) {
  var cp = (x2 - x1) * 0.44;
  return (
    'M ' + x1 + ' ' + yT1 +
    ' C ' + (x1 + cp) + ' ' + yT1 + ', ' + (x2 - cp) + ' ' + yT2 + ', ' + x2 + ' ' + yT2 +
    ' L ' + x2 + ' ' + yB2 +
    ' C ' + (x2 - cp) + ' ' + yB2 + ', ' + (x1 + cp) + ' ' + yB1 + ', ' + x1 + ' ' + yB1 +
    ' Z'
  );
}

// Helper: Center Spline Path for Animated Stream
function flowSplinePath(x1, y1, x2, y2) {
  var cp = (x2 - x1) * 0.44;
  return (
    'M ' + x1 + ' ' + y1 +
    ' C ' + (x1 + cp) + ' ' + y1 + ', ' + (x2 - cp) + ' ' + y2 + ', ' + x2 + ' ' + y2
  );
}

// Determine Stage 3 Bucket for a Contact
function getFlowStage3Id(c) {
  var status = c.status || 'not_contacted';
  if (status === 'replied' || status === 'referred' || status === 'interview' || c.replyReceived) {
    return 'engaged';
  }
  if (status === 'bump_sent' || status === 'follow_up_due' || c.followUpSent) {
    return 'touch2';
  }
  if (status === 'messaged') {
    return 'touch1';
  }
  if (status === 'closed') {
    return 'closed_unresp';
  }
  return 'uncontacted';
}

// Determine Stage 4 Bucket for a Contact
function getFlowStage4Id(c, stage3Id) {
  var status = c.status || 'not_contacted';
  if (status === 'closed') return 'outcome_archived';
  if (status === 'interview') return 'outcome_interview';
  if (status === 'referred') return 'outcome_referred';
  if (status === 'replied' || stage3Id === 'engaged') return 'outcome_dialogue';
  if (stage3Id === 'touch1' || stage3Id === 'touch2') return 'outcome_awaiting';
  if (stage3Id === 'uncontacted') return 'outcome_backlog';
  return 'outcome_archived';
}

// --- MAIN FLOW COMPONENT ---
function PipelineFlowView(props) {
  var SVG_W = FLOW_SVG_W;
  var PAD_TOP = FLOW_PAD_TOP;
  var PAD_BOTTOM = FLOW_PAD_BOTTOM;
  var NODE_W = FLOW_NODE_W;
  var NODE_GAP = FLOW_NODE_GAP;
  var MIN_NODE_H = FLOW_MIN_NODE_H;
  var X_POOL = FLOW_X_POOL;
  var X_TIER = FLOW_X_TIER;
  var X_STAGE = FLOW_X_STAGE;
  var X_OUTCOME = FLOW_X_OUTCOME;
  var COLORS = FLOW_COLORS;
  var ribbonPath = flowRibbonPath;
  var splinePath = flowSplinePath;
  var getStage3Id = getFlowStage3Id;
  var getStage4Id = getFlowStage4Id;

  var contacts = props.contacts || [];
    var targets = props.targets || [];
    var onOpenDossier = props.onOpenDossier;

    // Filter by tier or active status with sessionStorage persistence
    var activeFilter = S(function () {
      try {
        var saved = (typeof sessionStorage !== 'undefined') && sessionStorage.getItem('crm_flow_active_filter');
        if (saved && ['all', 'tier1', 'tier2', 'tier3', 'active'].indexOf(saved) !== -1) {
          return saved;
        }
      } catch (err) {}
      return 'all';
    });

    function handleFilterChange(filterId) {
      activeFilter[1](filterId);
      try {
        if (typeof sessionStorage !== 'undefined') {
          sessionStorage.setItem('crm_flow_active_filter', filterId);
        }
      } catch (err) {}
    }

    var filteredContacts = M(function () {
      if (activeFilter[0] === 'tier1') return contacts.filter(function (c) { return c.tier === 1 });
      if (activeFilter[0] === 'tier2') return contacts.filter(function (c) { return c.tier === 2 });
      if (activeFilter[0] === 'tier3') return contacts.filter(function (c) { return c.tier === 3 });
      if (activeFilter[0] === 'active') {
        return contacts.filter(function (c) { return c.status !== 'not_contacted' && c.status !== 'closed' });
      }
      return contacts;
    }, [contacts, activeFilter[0]]);

    // KPI Metrics calculation
    var metrics = M(function () {
      var total = contacts.length || 1;
      var t1t2Count = contacts.filter(function (c) { return c.tier === 1 || c.tier === 2 }).length;
      var activeCount = contacts.filter(function (c) {
        return c.status === 'messaged' || c.status === 'follow_up_due' || c.status === 'bump_sent' || c.status === 'replied';
      }).length;
      var messagedCount = contacts.filter(function (c) { return c.status !== 'not_contacted' }).length || 1;
      var repliedCount = contacts.filter(function (c) {
        return c.status === 'replied' || c.status === 'referred' || c.status === 'interview' || c.replyReceived;
      }).length;
      var convertedCount = contacts.filter(function (c) {
        return c.status === 'referred' || c.status === 'interview';
      }).length;

      return {
        total: contacts.length,
        t1t2Percent: Math.round((t1t2Count / total) * 100),
        activeCount: activeCount,
        replyRate: Math.round((repliedCount / messagedCount) * 100),
        convertedCount: convertedCount
      };
    }, [contacts]);

    // Graph Construction & Aggregation
    var graph = M(function () {
      var poolCount = filteredContacts.length;

      // Stage 2 Nodes: Tiers
      var t1Contacts = [];
      var t2Contacts = [];
      var t3Contacts = [];

      filteredContacts.forEach(function (c) {
        if (c.tier === 1) t1Contacts.push(c);
        else if (c.tier === 2) t2Contacts.push(c);
        else t3Contacts.push(c);
      });

      var stage2Nodes = [
        { id: 'tier1', name: 'Tier 1: Hiring & Talent Leads', short: 'Tier 1', color: COLORS.tier1, contacts: t1Contacts, count: t1Contacts.length },
        { id: 'tier2', name: 'Tier 2: Senior SRE & Tech Leads', short: 'Tier 2', color: COLORS.tier2, contacts: t2Contacts, count: t2Contacts.length },
        { id: 'tier3', name: 'Tier 3: Cloud & DevOps Peers', short: 'Tier 3', color: COLORS.tier3, contacts: t3Contacts, count: t3Contacts.length }
      ];

      // Stage 3 Nodes: Outreach Lifecycle
      var s3Groups = {
        uncontacted: [],
        touch1: [],
        touch2: [],
        engaged: [],
        closed_unresp: []
      };

      filteredContacts.forEach(function (c) {
        var s3Id = getStage3Id(c);
        if (s3Groups[s3Id]) s3Groups[s3Id].push(c);
      });

      var stage3Nodes = [
        { id: 'uncontacted', name: 'Uncontacted / Prospecting', short: 'Uncontacted', color: COLORS.uncontacted, contacts: s3Groups.uncontacted, count: s3Groups.uncontacted.length },
        { id: 'touch1', name: 'Touch 1: Messaged', short: 'Touch 1', color: COLORS.touch1, contacts: s3Groups.touch1, count: s3Groups.touch1.length },
        { id: 'touch2', name: 'Touch 2: Bump / Due', short: 'Touch 2', color: COLORS.touch2, contacts: s3Groups.touch2, count: s3Groups.touch2.length },
        { id: 'engaged', name: 'Inbound Replied / Engaged', short: 'Replied', color: COLORS.engaged, contacts: s3Groups.engaged, count: s3Groups.engaged.length },
        { id: 'closed_unresp', name: 'Closed (Unresponsive)', short: 'Closed', color: COLORS.closed_unresp, contacts: s3Groups.closed_unresp, count: s3Groups.closed_unresp.length }
      ];

      // Stage 4 Nodes: Terminal Conversions
      var s4Groups = {
        outcome_interview: [],
        outcome_referred: [],
        outcome_dialogue: [],
        outcome_awaiting: [],
        outcome_backlog: [],
        outcome_archived: []
      };

      filteredContacts.forEach(function (c) {
        var s3Id = getStage3Id(c);
        var s4Id = getStage4Id(c, s3Id);
        if (s4Groups[s4Id]) s4Groups[s4Id].push(c);
      });

      var stage4Nodes = [
        { id: 'outcome_interview', name: 'Interview Loop / Won', short: 'Interview', color: COLORS.interview, contacts: s4Groups.outcome_interview, count: s4Groups.outcome_interview.length },
        { id: 'outcome_referred', name: 'Referred / Applied', short: 'Referred', color: COLORS.referred, contacts: s4Groups.outcome_referred, count: s4Groups.outcome_referred.length },
        { id: 'outcome_dialogue', name: 'Active Dialogue', short: 'Dialogue', color: COLORS.active_dialogue, contacts: s4Groups.outcome_dialogue, count: s4Groups.outcome_dialogue.length },
        { id: 'outcome_awaiting', name: 'Awaiting Response', short: 'Awaiting', color: COLORS.awaiting, contacts: s4Groups.outcome_awaiting, count: s4Groups.outcome_awaiting.length },
        { id: 'outcome_backlog', name: 'Queued Backlog', short: 'Backlog', color: COLORS.backlog, contacts: s4Groups.outcome_backlog, count: s4Groups.outcome_backlog.length },
        { id: 'outcome_archived', name: 'Archived (2-Touch Rule)', short: 'Archived', color: COLORS.archived, contacts: s4Groups.outcome_archived, count: s4Groups.outcome_archived.length }
      ];

      // Vertical Space & Height Calculations
      var maxCount = Math.max(poolCount, 1);
      var usableH = 460;
      var scale = usableH / maxCount;

      function hFor(count) {
        if (count <= 0) return 0;
        return Math.max(MIN_NODE_H, Math.round(count * scale));
      }

      // 1. Stage 1 Position
      var stage1Node = {
        id: 'pool',
        name: 'Total Outreach Pool',
        short: 'Outreach Pool',
        color: COLORS.pool,
        count: poolCount,
        x: X_POOL,
        height: Math.max(MIN_NODE_H * 2, hFor(poolCount)),
        y: PAD_TOP + (usableH - Math.max(MIN_NODE_H * 2, hFor(poolCount))) / 2
      };

      // 2. Stage 2 Positions
      var activeStage2 = stage2Nodes.filter(function (n) { return n.count > 0 });
      if (activeStage2.length === 0) activeStage2 = stage2Nodes;
      var s2TotalH = activeStage2.reduce(function (s, n) { return s + hFor(n.count) }, 0) + (activeStage2.length - 1) * NODE_GAP;
      var s2StartY = PAD_TOP + Math.max(0, (usableH - s2TotalH) / 2);
      var curY2 = s2StartY;
      activeStage2.forEach(function (n) {
        n.height = hFor(n.count);
        n.x = X_TIER;
        n.y = curY2;
        curY2 += n.height + NODE_GAP;
      });

      // 3. Stage 3 Positions
      var activeStage3 = stage3Nodes.filter(function (n) { return n.count > 0 });
      var s3TotalH = activeStage3.reduce(function (s, n) { return s + hFor(n.count) }, 0) + (activeStage3.length - 1) * 16;
      var s3StartY = PAD_TOP + Math.max(0, (usableH - s3TotalH) / 2);
      var curY3 = s3StartY;
      activeStage3.forEach(function (n) {
        n.height = hFor(n.count);
        n.x = X_STAGE;
        n.y = curY3;
        curY3 += n.height + 16;
      });

      // 4. Stage 4 Positions
      var activeStage4 = stage4Nodes.filter(function (n) { return n.count > 0 });
      var s4TotalH = activeStage4.reduce(function (s, n) { return s + hFor(n.count) }, 0) + (activeStage4.length - 1) * 14;
      var s4StartY = PAD_TOP + Math.max(0, (usableH - s4TotalH) / 2);
      var curY4 = s4StartY;
      activeStage4.forEach(function (n) {
        n.height = hFor(n.count);
        n.x = X_OUTCOME;
        n.y = curY4;
        curY4 += n.height + 14;
      });

      // --- Ribbons Construction ---
      // 1 -> 2 Ribbons (Pool -> Tiers)
      var r1to2 = [];
      var offPool = 0;
      activeStage2.forEach(function (n) {
        if (n.count <= 0) return;
        var rH = n.height;
        r1to2.push({
          id: 'r_pool_' + n.id,
          stage: 1,
          sourceId: 'pool',
          targetId: n.id,
          sourceName: stage1Node.short,
          targetName: n.short,
          sourceColor: stage1Node.color,
          targetColor: n.color,
          count: n.count,
          srcT: stage1Node.y + offPool,
          srcB: stage1Node.y + offPool + rH,
          dstT: n.y,
          dstB: n.y + rH,
          x1: stage1Node.x + NODE_W,
          x2: n.x
        });
        offPool += rH;
      });

      // 2 -> 3 Ribbons (Tiers -> Lifecycle Stages)
      var r2to3 = [];
      var s2OutOff = {};
      var s3InOff = {};
      activeStage2.forEach(function (n) { s2OutOff[n.id] = 0 });
      activeStage3.forEach(function (n) { s3InOff[n.id] = 0 });

      activeStage2.forEach(function (s2) {
        activeStage3.forEach(function (s3) {
          // Count contacts belonging to both s2 and s3
          var matched = s2.contacts.filter(function (c) { return getStage3Id(c) === s3.id });
          var count = matched.length;
          if (count <= 0) return;

          var fractionS2 = count / s2.count;
          var sliceH_S2 = s2.height * fractionS2;
          var fractionS3 = count / s3.count;
          var sliceH_S3 = s3.height * fractionS3;

          var o2 = s2OutOff[s2.id] || 0;
          var o3 = s3InOff[s3.id] || 0;

          r2to3.push({
            id: 'r_' + s2.id + '_' + s3.id,
            stage: 2,
            sourceId: s2.id,
            targetId: s3.id,
            sourceName: s2.short,
            targetName: s3.short,
            sourceColor: s2.color,
            targetColor: s3.color,
            count: count,
            srcT: s2.y + o2,
            srcB: s2.y + o2 + sliceH_S2,
            dstT: s3.y + o3,
            dstB: s3.y + o3 + sliceH_S3,
            x1: s2.x + NODE_W,
            x2: s3.x
          });

          s2OutOff[s2.id] = o2 + sliceH_S2;
          s3InOff[s3.id] = o3 + sliceH_S3;
        });
      });

      // 3 -> 4 Ribbons (Lifecycle Stages -> Terminal Outcomes)
      var r3to4 = [];
      var s3OutOff = {};
      var s4InOff = {};
      activeStage3.forEach(function (n) { s3OutOff[n.id] = 0 });
      activeStage4.forEach(function (n) { s4InOff[n.id] = 0 });

      activeStage3.forEach(function (s3) {
        activeStage4.forEach(function (s4) {
          var matched = s3.contacts.filter(function (c) { return getStage4Id(c, s3.id) === s4.id });
          var count = matched.length;
          if (count <= 0) return;

          var fractionS3 = count / s3.count;
          var sliceH_S3 = s3.height * fractionS3;
          var fractionS4 = count / s4.count;
          var sliceH_S4 = s4.height * fractionS4;

          var o3 = s3OutOff[s3.id] || 0;
          var o4 = s4InOff[s4.id] || 0;

          r3to4.push({
            id: 'r_' + s3.id + '_' + s4.id,
            stage: 3,
            sourceId: s3.id,
            targetId: s4.id,
            sourceName: s3.short,
            targetName: s4.short,
            sourceColor: s3.color,
            targetColor: s4.color,
            count: count,
            srcT: s3.y + o3,
            srcB: s3.y + o3 + sliceH_S3,
            dstT: s4.y + o4,
            dstB: s4.y + o4 + sliceH_S4,
            x1: s3.x + NODE_W,
            x2: s4.x
          });

          s3OutOff[s3.id] = o3 + sliceH_S3;
          s4InOff[s4.id] = o4 + sliceH_S4;
        });
      });

      var maxBottom = Math.max(
        stage1Node.y + stage1Node.height,
        curY2,
        curY3,
        curY4,
        usableH + PAD_TOP
      );

      var finalH = Math.max(maxBottom + PAD_BOTTOM, 640);

      return {
        stage1Node: stage1Node,
        stage2Nodes: activeStage2,
        stage3Nodes: activeStage3,
        stage4Nodes: activeStage4,
        r1to2: r1to2,
        r2to3: r2to3,
        r3to4: r3to4,
        finalH: finalH,
        totalContacts: poolCount
      };
    }, [filteredContacts]);

    // ViewBox & Canvas Transform State
    var viewBox = S({ x: 0, y: 0, w: SVG_W, h: graph.finalH });
    var isDragging = S(false);
    var dragStart = S({ clientX: 0, clientY: 0, startX: 0, startY: 0 });
    var isFullscreen = S(false);
    var showStreams = S(!(typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches));

    // Hover & Pin Selection State
    var hoverItem = S(null); // { kind: 'node'|'ribbon', data: ... }
    var pinnedItem = S(null);
    var activeInspect = hoverItem[0] || pinnedItem[0];

    // Element Refs
    var wrapperRef = U(null);
    var containerRef = U(null);
    var svgRef = U(null);
    var pointerDownRef = U(false);

    // Keep viewBox height in sync when graph layout updates
    E(function () {
      viewBox[1](function (prev) {
        if (prev.x === 0 && prev.y === 0 && prev.w === SVG_W) {
          return { x: 0, y: 0, w: SVG_W, h: graph.finalH };
        }
        return prev;
      });
    }, [graph.finalH]);

    // Pointer Handlers for Pan & Drag
    function handlePointerDown(e) {
      if (e.button !== 0) return;
      var el = e.target;
      if (el && el.closest && el.closest('button, [data-no-pan="true"]')) return;
      pointerDownRef.current = true;
      dragStart[1]({
        clientX: e.clientX,
        clientY: e.clientY,
        startX: viewBox[0].x,
        startY: viewBox[0].y
      });
    }

    function handlePointerMove(e) {
      if (!pointerDownRef.current || !containerRef.current) return;
      var dx = e.clientX - dragStart[0].clientX;
      var dy = e.clientY - dragStart[0].clientY;

      if (!isDragging[0]) {
        if (Math.hypot(dx, dy) < 4) return;
        isDragging[1](true);
        try {
          containerRef.current.setPointerCapture(e.pointerId);
        } catch (err) {}
      }

      var rect = containerRef.current.getBoundingClientRect();
      var scaleX = viewBox[0].w / (rect.width || 1);
      var scaleY = viewBox[0].h / (rect.height || 1);

      viewBox[1](function (prev) {
        var rawX = dragStart[0].startX - dx * scaleX;
        var rawY = dragStart[0].startY - dy * scaleY;
        var maxPanX = SVG_W * 0.7;
        var maxPanY = graph.finalH * 0.7;
        var clampedX = Math.max(-maxPanX, Math.min(maxPanX, rawX));
        var clampedY = Math.max(-maxPanY, Math.min(maxPanY, rawY));
        return Object.assign({}, prev, {
          x: clampedX,
          y: clampedY
        });
      });
    }

    function handlePointerUp(e) {
      pointerDownRef.current = false;
      if (isDragging[0]) {
        isDragging[1](false);
        try {
          if (containerRef.current && containerRef.current.hasPointerCapture(e.pointerId)) {
            containerRef.current.releasePointerCapture(e.pointerId);
          }
        } catch (err) {}
      }
    }

    // Zoom Math anchored at cursor or center
    var zoomAt = C(function (factor, clientX, clientY) {
      var rect = containerRef.current ? containerRef.current.getBoundingClientRect() : null;
      var normX = (rect && clientX !== undefined && rect.width > 0)
        ? Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
        : 0.5;
      var normY = (rect && clientY !== undefined && rect.height > 0)
        ? Math.max(0, Math.min(1, (clientY - rect.top) / rect.height))
        : 0.5;

      viewBox[1](function (prev) {
        var cursorSvgX = prev.x + normX * prev.w;
        var cursorSvgY = prev.y + normY * prev.h;

        var minW = SVG_W / 3;
        var maxW = SVG_W * 2.2;
        var newW = Math.max(minW, Math.min(maxW, prev.w / factor));
        var newH = newW * (graph.finalH / SVG_W);

        return {
          x: cursorSvgX - normX * newW,
          y: cursorSvgY - normY * newH,
          w: newW,
          h: newH
        };
      });
    }, [graph.finalH]);

    function handleResetView() {
      viewBox[1]({ x: 0, y: 0, w: SVG_W, h: graph.finalH });
      pinnedItem[1](null);
      hoverItem[1](null);
    }

    // Wheel zoom listener
    E(function () {
      function onWheel(e) {
        var targetEl = e.target && e.target.nodeType === 3 ? e.target.parentElement : e.target;
        if (targetEl && targetEl.closest && targetEl.closest('[data-no-pan]')) return;
        if (e.ctrlKey || isFullscreen[0]) {
          e.preventDefault();
          var factor = e.deltaY < 0 ? 1.12 : 0.88;
          zoomAt(factor, e.clientX, e.clientY);
        }
      }
      var el = containerRef.current;
      if (!el) return;
      el.addEventListener('wheel', onWheel, { passive: false });
      return function () { el.removeEventListener('wheel', onWheel) };
    }, [zoomAt, isFullscreen[0]]);

    // Export SVG Vector Graphic
    function handleExportSvg() {
      if (!svgRef.current) return;
      var cloned = svgRef.current.cloneNode(true);
      cloned.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      cloned.setAttribute('width', String(SVG_W));
      cloned.setAttribute('height', String(graph.finalH));
      cloned.setAttribute('viewBox', '0 0 ' + SVG_W + ' ' + graph.finalH);

      var styleEl = document.createElementNS('http://www.w3.org/2000/svg', 'style');
      styleEl.textContent = 'svg { font-family: "Figtree", system-ui, sans-serif; background: #ffffff; }';
      cloned.insertBefore(styleEl, cloned.firstChild);

      var bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      bgRect.setAttribute('x', '0');
      bgRect.setAttribute('y', '0');
      bgRect.setAttribute('width', String(SVG_W));
      bgRect.setAttribute('height', String(graph.finalH));
      bgRect.setAttribute('fill', '#ffffff');
      cloned.insertBefore(bgRect, styleEl.nextSibling);

      var xml = new XMLSerializer().serializeToString(cloned);
      var blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'networking-pipeline-flow-' + todayStr() + '.svg';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }

    // Fullscreen Toggle
    function toggleFullscreen() {
      var next = !isFullscreen[0];
      isFullscreen[1](next);
      try {
        if (next && wrapperRef.current && wrapperRef.current.requestFullscreen) {
          wrapperRef.current.requestFullscreen();
        } else if (!next && document.fullscreenElement) {
          document.exitFullscreen();
        }
      } catch (err) {}
    }

    // Tagged contacts for instant end-to-end lineage resolution
    var taggedContacts = M(function () {
      return filteredContacts.map(function (c) {
        var s2 = c.tier === 1 ? 'tier1' : (c.tier === 2 ? 'tier2' : 'tier3');
        var s3 = getStage3Id(c);
        var s4 = getStage4Id(c, s3);
        return {
          contact: c,
          s1: 'pool',
          s2: s2,
          s3: s3,
          s4: s4,
          r12: 'r_pool_' + s2,
          r23: 'r_' + s2 + '_' + s3,
          r34: 'r_' + s3 + '_' + s4
        };
      });
    }, [filteredContacts]);

    // Active path tracing: computes full upstream & downstream lineage for hovered/pinned target
    var activePathSets = M(function () {
      if (!activeInspect) return null;

      var nodeSet = {};
      var ribbonSet = {};
      var matchCount = 0;

      taggedContacts.forEach(function (tc) {
        var match = false;
        if (activeInspect.kind === 'node') {
          if (activeInspect.id === 'pool') match = true;
          else if (activeInspect.id === tc.s2) match = true;
          else if (activeInspect.id === tc.s3) match = true;
          else if (activeInspect.id === tc.s4) match = true;
        } else if (activeInspect.kind === 'ribbon') {
          if (activeInspect.stage === 1) {
            match = (tc.s2 === activeInspect.targetId);
          } else if (activeInspect.stage === 2) {
            match = (tc.s2 === activeInspect.sourceId && tc.s3 === activeInspect.targetId);
          } else if (activeInspect.stage === 3) {
            match = (tc.s3 === activeInspect.sourceId && tc.s4 === activeInspect.targetId);
          }
        }

        if (match) {
          matchCount++;
          nodeSet[tc.s1] = true;
          nodeSet[tc.s2] = true;
          nodeSet[tc.s3] = true;
          nodeSet[tc.s4] = true;
          ribbonSet[tc.r12] = true;
          ribbonSet[tc.r23] = true;
          ribbonSet[tc.r34] = true;
        }
      });

      return {
        nodes: nodeSet,
        ribbons: ribbonSet,
        count: matchCount
      };
    }, [taggedContacts, activeInspect]);

    // Contact list for the currently pinned node/ribbon
    var drawerContacts = M(function () {
      if (!pinnedItem[0]) return [];
      var target = pinnedItem[0];
      var matches = [];

      taggedContacts.forEach(function (tc) {
        var match = false;
        if (target.kind === 'node') {
          if (target.id === 'pool') match = true;
          else if (target.id === tc.s2) match = true;
          else if (target.id === tc.s3) match = true;
          else if (target.id === tc.s4) match = true;
        } else if (target.kind === 'ribbon') {
          if (target.stage === 1) {
            match = (tc.s2 === target.targetId);
          } else if (target.stage === 2) {
            match = (tc.s2 === target.sourceId && tc.s3 === target.targetId);
          } else if (target.stage === 3) {
            match = (tc.s3 === target.sourceId && tc.s4 === target.targetId);
          }
        }
        if (match) {
          matches.push(tc.contact);
        }
      });
      return matches;
    }, [taggedContacts, pinnedItem[0]]);

    var drawerSearch = S('');

    var filteredDrawerContacts = M(function () {
      var query = drawerSearch[0].trim().toLowerCase();
      if (!query) return drawerContacts;
      return drawerContacts.filter(function (c) {
        var name = (c.name || '').toLowerCase();
        var company = (c.company || '').toLowerCase();
        var role = (c.role || '').toLowerCase();
        return name.indexOf(query) !== -1 || company.indexOf(query) !== -1 || role.indexOf(query) !== -1;
      });
    }, [drawerContacts, drawerSearch[0]]);

    // Clear search and auto-close drawer if selection has 0 contacts under new filter
    E(function () {
      drawerSearch[1]('');
      if (pinnedItem[0] && drawerContacts.length === 0) {
        pinnedItem[1](null);
      }
    }, [activeFilter[0], drawerContacts.length]);

    // Sync state when browser native fullscreen is exited (e.g. via Esc)
    E(function () {
      if (typeof document === 'undefined' || !document.addEventListener) return;
      function onFullscreenChange() {
        if (!document.fullscreenElement && isFullscreen[0]) {
          isFullscreen[1](false);
        }
      }
      document.addEventListener('fullscreenchange', onFullscreenChange);
      return function () { document.removeEventListener('fullscreenchange', onFullscreenChange); };
    }, [isFullscreen[0]]);

    // Escape key listener: close drawer first, otherwise exit fullscreen
    E(function () {
      function onKeyDown(e) {
        if (e.key !== 'Escape') return;
        if (pinnedItem[0]) {
          e.preventDefault();
          pinnedItem[1](null);
          return;
        }
        if (isFullscreen[0]) {
          e.preventDefault();
          isFullscreen[1](false);
          try {
            if (typeof document !== 'undefined' && document.fullscreenElement && document.exitFullscreen) {
              document.exitFullscreen();
            }
          } catch (err) {}
        }
      }
      window.addEventListener('keydown', onKeyDown);
      return function () { window.removeEventListener('keydown', onKeyDown); };
    }, [pinnedItem[0], isFullscreen[0]]);

    function isRibbonActive(r) {
      if (!activePathSets) return true;
      return !!activePathSets.ribbons[r.id];
    }

    function isNodeActive(nodeId) {
      if (!activePathSets) return true;
      return !!activePathSets.nodes[nodeId];
    }

    var zoomPercent = Math.round((SVG_W / viewBox[0].w) * 100);

    return h('div', {
      ref: wrapperRef,
      className: 'flex flex-col h-full bg-surface-900 overflow-hidden select-none',
      style: isFullscreen[0] ? {
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100vh',
        zIndex: 99999,
        background: 'var(--surface-900)'
      } : {}
    },
      contacts.length === 0 ? h('div', { className: 'px-6 py-3 text-xs text-surface-400 border-b border-surface-600/80' }, 'Nothing in motion yet. Message a contact from the dashboard draft button to start the flow.') : null,

      // ── KPI Summary Cards Bar ─────────────────────────────────────────
      h('div', { className: 'px-6 pt-5 pb-3 border-b border-surface-600 bg-surface-700 flex flex-wrap items-center justify-between gap-4 shrink-0' },
        h('div', { className: 'flex flex-wrap items-center gap-3' },
          // Total Pool Badge
          h('div', { className: 'px-3.5 py-2 rounded-[10px] bg-surface-800 border border-surface-600 flex items-center gap-3' },
            h('div', { className: 'w-2 h-2 rounded-full bg-brand-500' }),
            h('div', null,
              h('div', { className: 'text-xs text-surface-400' }, 'Contacts'),
              h('div', { className: 'text-sm font-medium text-surface-100 tabular-nums' }, metrics.total + ' Contacts'))),

          // T1/T2 Ratio Badge
          h('div', { className: 'px-3.5 py-2 rounded-[10px] bg-surface-800 border border-surface-600 flex items-center gap-3' },
            h('div', { className: 'w-2 h-2 rounded-full bg-surface-100' }),
            h('div', null,
              h('div', { className: 'text-xs text-surface-400' }, 'T1/T2 Seniority'),
              h('div', { className: 'text-sm font-medium text-surface-100 tabular-nums' }, metrics.t1t2Percent + '%'))),

          // Active In-Flight Badge
          h('div', { className: 'px-3.5 py-2 rounded-[10px] bg-surface-800 border border-surface-600 flex items-center gap-3' },
            h('div', { className: 'w-2 h-2 rounded-full shrink-0', style: { background: 'var(--status-warn)' } }),
            h('div', null,
              h('div', { className: 'text-xs text-surface-400' }, 'In conversation'),
              h('div', { className: 'text-sm font-medium text-surface-100 tabular-nums' }, metrics.activeCount + ' Active'))),

          // Reply Rate Badge
          h('div', { className: 'px-3.5 py-2 rounded-[10px] bg-surface-800 border border-surface-600 flex items-center gap-3' },
            h('div', { className: 'w-2 h-2 rounded-full bg-success-500' }),
            h('div', null,
              h('div', { className: 'text-xs text-surface-400' }, 'Inbound Reply Rate'),
              h('div', { className: 'text-sm font-medium text-surface-100 tabular-nums' }, metrics.replyRate + '%'))),

          // Conversions Badge
          h('div', { className: 'px-3.5 py-2 rounded-[10px] bg-surface-800 border border-surface-600 flex items-center gap-3' },
            h('div', { className: 'w-2 h-2 rounded-full bg-surface-400' }),
            h('div', null,
              h('div', { className: 'text-xs text-surface-400' }, 'Referred & Loops'),
              h('div', { className: 'text-sm font-medium text-surface-100 tabular-nums' }, metrics.convertedCount + ' High-Value')))),

        // Filter Chips (All, T1, T2, T3, Active)
        h('div', { className: 'flex items-center gap-1.5 bg-surface-850 p-1 rounded-md border border-surface-600' },
          [
            { id: 'all', label: 'All Contacts' },
            { id: 'tier1', label: 'Tier 1 Only' },
            { id: 'tier2', label: 'Tier 2 Only' },
            { id: 'tier3', label: 'Tier 3 Only' },
            { id: 'active', label: 'Active Pipeline' }
          ].map(function (chip) {
            var isSelected = activeFilter[0] === chip.id;
            return h('button', {
              key: chip.id,
              className: 'px-2.5 py-1 text-xs font-medium rounded-md transition-colors ' +
                (isSelected
                  ? 'bg-surface-100 text-surface-50'
                  : 'text-surface-400 hover:text-surface-100 hover:bg-surface-700'),
              onClick: function () { handleFilterChange(chip.id) }
            }, chip.label);
          }))),

      // ── Main Canvas Viewport Container ─────────────────────────────────
      h('div', {
        ref: containerRef,
        onPointerDown: handlePointerDown,
        onPointerMove: handlePointerMove,
        onPointerUp: handlePointerUp,
        onPointerCancel: handlePointerUp,
        onDoubleClick: handleResetView,
        className: 'flex-1 relative overflow-x-auto md:overflow-hidden flex items-center justify-start md:justify-center',
        style: {
          cursor: isDragging[0] ? 'grabbing' : 'grab',
          background: 'var(--surface-950)',
          touchAction: 'none'
        }
      },
        // Floating Top Inspection / Tooltip Banner
        activeInspect ? h('div', {
          className: 'absolute top-4 left-1/2 -translate-x-1/2 px-4 py-2 rounded-[10px] bg-surface-800 z-30 flex items-center gap-3 text-xs font-medium text-surface-100 pointer-events-auto transition-colors duration-150',
          style: {
            border: '1.5px solid ' + (activeInspect.color || '#a52a1a'),
            boxShadow: 'var(--shadow-float)'
          },
          'data-no-pan': 'true'
        },
          pinnedItem[0] ? h('span', { className: 'text-brand-500 text-xs font-medium' }, 'Pinned') : null,
          activeInspect.color ? h('div', { className: 'w-2 h-2 rounded-full shrink-0', style: { background: activeInspect.color } }) : null,
          h('span', { className: 'font-medium text-surface-100' }, activeInspect.name || activeInspect.short || 'Selection'),
          h('span', {
            className: 'font-medium px-2 py-0.5 rounded-md text-xs tabular-nums',
            style: {
              color: '#171716',
              background: 'rgba(23,23,22,0.06)',
              border: '1px solid rgba(23,23,22,0.12)'
            }
          }, activeInspect.count + ' contacts (' + Math.round((activeInspect.count / (graph.totalContacts || 1)) * 100) + '%)'),
          pinnedItem[0] ? h('button', {
            className: 'ml-2 text-xs text-surface-400 hover:text-surface-100 underline',
            onClick: function () { pinnedItem[1](null) }
          }, 'Close Drawer (Esc)') : null
        ) : null,

        // Floating Interactive Control Dock (Top-Right on desktop, Bottom-Right horizontal on mobile)
        h('div', {
          className: 'absolute bottom-3 right-3 sm:bottom-auto sm:top-4 sm:right-4 flex-row sm:flex-col items-center gap-1 bg-surface-800 border border-surface-600 rounded-[10px] p-1 z-40 transition-transform duration-200 ' +
            (pinnedItem[0] ? 'hidden sm:flex sm:-translate-x-[24.5rem]' : 'flex translate-x-0'),
          style: { transitionTimingFunction: 'var(--ease-out)', boxShadow: 'var(--shadow-float)' },
          'data-no-pan': 'true',
          onPointerDown: function (e) { e.stopPropagation() },
          onClick: function (e) { e.stopPropagation() }
        },
          // Zoom In
          h('button', {
            className: 'w-11 h-11 sm:w-7 sm:h-7 rounded-md flex items-center justify-center text-surface-300 hover:text-surface-100 hover:bg-surface-700/70',
            title: 'Zoom In (Ctrl + Scroll)',
            'aria-label': 'Zoom in',
            onClick: function () { zoomAt(1.25) }
          }, '+'),

          // Zoom % Label
          h('span', { className: 'text-[11px] font-mono text-surface-400 select-none py-0.5' }, zoomPercent + '%'),

          // Zoom Out
          h('button', {
            className: 'w-11 h-11 sm:w-7 sm:h-7 rounded-md flex items-center justify-center text-surface-300 hover:text-surface-100 hover:bg-surface-700/70',
            title: 'Zoom Out (Ctrl + Scroll)',
            'aria-label': 'Zoom out',
            onClick: function () { zoomAt(0.8) }
          }, '−'),

          // Reset 100%
          h('button', {
            className: 'w-11 h-11 sm:w-7 sm:h-7 rounded-md flex items-center justify-center text-surface-300 hover:text-surface-100 hover:bg-surface-700/70 font-mono text-[11px]',
            title: 'Reset View (Fit 100%)',
            'aria-label': 'Reset view',
            onClick: handleResetView
          }, '↺'),

          h('div', { className: 'w-4 h-px bg-surface-700/70 my-0.5' }),

          // Flow Animation Toggle
          h('button', {
            className: 'w-11 h-11 sm:w-7 sm:h-7 rounded-md flex items-center justify-center ' +
              (showStreams[0] ? 'bg-brand-500/10 text-brand-500' : 'text-surface-400 hover:text-surface-100 hover:bg-surface-700/70'),
            title: showStreams[0] ? 'Disable Stream Pulse Animation' : 'Enable Stream Pulse Animation',
            'aria-label': showStreams[0] ? 'Disable stream pulse' : 'Enable stream pulse',
            onClick: function () { showStreams[1](function (p) { return !p }) }
          }, h(Icon, { name: 'flow', className: 'w-3.5 h-3.5' })),

          // Export SVG
          h('button', {
            className: 'w-11 h-11 sm:w-7 sm:h-7 rounded-md flex items-center justify-center text-surface-300 hover:text-surface-100 hover:bg-surface-700/70',
            title: 'Download Flow Diagram as SVG',
            'aria-label': 'Download flow diagram as SVG',
            onClick: handleExportSvg
          }, h(Icon, { name: 'download', className: 'w-3.5 h-3.5' })),

          // Fullscreen Toggle
          h('button', {
            className: 'w-11 h-11 sm:w-7 sm:h-7 rounded-md flex items-center justify-center text-surface-300 hover:text-surface-100 hover:bg-surface-700/70',
            title: isFullscreen[0] ? 'Exit Fullscreen (Esc)' : 'Fullscreen Viewport',
            'aria-label': isFullscreen[0] ? 'Exit fullscreen' : 'Enter fullscreen',
            onClick: toggleFullscreen
          }, isFullscreen[0] ? '✕' : '⤢')),

        // ── Pure SVG Flow Canvas ─────────────────────────────────────────
        h('svg', {
          ref: svgRef,
          viewBox: viewBox[0].x + ' ' + viewBox[0].y + ' ' + viewBox[0].w + ' ' + viewBox[0].h,
          className: 'crm-flow-svg min-w-[900px] md:min-w-0 w-full h-full block shrink-0'
        },
          // Definitions: CSS Keyframe & Gradients
          h('defs', null,
            h('style', null,
              '@keyframes crmFlowCurrentPulse {' +
              '  0% { stroke-dashoffset: 48; }' +
              '  100% { stroke-dashoffset: 0; }' +
              '}' +
              '.crm-flow-stream {' +
              '  stroke-dasharray: 6, 18;' +
              '  stroke-linecap: round;' +
              '  animation: crmFlowCurrentPulse 1.6s linear infinite;' +
              '}' +
              '@media (prefers-reduced-motion: reduce) { .crm-flow-stream { animation: none; } }'
            ),

            // Ribbon gradients: source color only, fading in opacity toward
            // the target. Blending hues end to end passes through muddy
            // grey or off-hues mid-ribbon, so ribbons never change hue.
            graph.r1to2.concat(graph.r2to3, graph.r3to4).map(function (r) {
              return h('linearGradient', {
                key: 'grad_' + r.id,
                id: 'grad_' + r.id,
                x1: '0',
                y1: '0',
                x2: '1',
                y2: '0'
              },
                h('stop', { offset: '0%', stopColor: r.sourceColor, stopOpacity: 0.48 }),
                h('stop', { offset: '100%', stopColor: r.sourceColor, stopOpacity: 0.3 })
              );
            })
          ),

          // Stage Column Headers
          h('g', { className: 'stage-headers' },
            [
              { x: X_POOL, label: '1. Sourcing pool', sub: 'Target pipeline base' },
              { x: X_TIER, label: '2. Target personas', sub: 'Decision makers and leads' },
              { x: X_STAGE, label: '3. Outreach lifecycle', sub: 'Touchpoint progression' },
              { x: X_OUTCOME, label: '4. Conversions', sub: 'Referrals and interviews' }
            ].map(function (hdr, i) {
              return h('g', { key: 'hdr_' + i },
                h('text', {
                  x: hdr.x,
                  y: PAD_TOP - 36,
                  fill: '#64645e',
                  fontSize: '11px',
                  fontWeight: '600'
                }, hdr.label),
                h('text', {
                  x: hdr.x,
                  y: PAD_TOP - 20,
                  fill: '#64645e',
                  fontSize: '9px',
                  fontWeight: '500'
                }, hdr.sub)
              );
            })
          ),

          // ── Flow Ribbons ───────────────────────────────────────────────
          h('g', { className: 'flow-ribbons' },
            graph.r1to2.concat(graph.r2to3, graph.r3to4).map(function (r) {
              var isActive = isRibbonActive(r);
              var opacity = isActive ? 0.8 : 0.08;
              var dRibbon = ribbonPath(r.x1, r.srcT, r.srcB, r.x2, r.dstT, r.dstB);
              var dSpline = splinePath(r.x1, (r.srcT + r.srcB) / 2, r.x2, (r.dstT + r.dstB) / 2);
              var ribbonName = (r.sourceName && r.targetName) ? (r.sourceName + ' → ' + r.targetName) : (r.count + ' Contacts Flowing');
              function hoverIn() {
                hoverItem[1]({
                  kind: 'ribbon', id: r.id, stage: r.stage,
                  sourceId: r.sourceId, targetId: r.targetId,
                  sourceName: r.sourceName, targetName: r.targetName,
                  count: r.count, name: ribbonName
                });
              }
              function pin() {
                if (pinnedItem[0] && pinnedItem[0].id === r.id) pinnedItem[1](null);
                else pinnedItem[1]({
                  kind: 'ribbon', id: r.id, stage: r.stage,
                  sourceId: r.sourceId, targetId: r.targetId,
                  sourceName: r.sourceName, targetName: r.targetName,
                  color: r.targetColor || r.sourceColor,
                  count: r.count, name: ribbonName
                });
              }

              return h('g', {
                key: r.id,
                className: 'cursor-pointer transition-opacity duration-150',
                style: { opacity: opacity },
                tabIndex: 0,
                role: 'button',
                'aria-label': ribbonName + ', ' + r.count + ' contacts. Press Enter to pin.',
                onMouseEnter: hoverIn,
                onMouseLeave: function () { hoverItem[1](null) },
                onFocus: hoverIn,
                onBlur: function () { hoverItem[1](null) },
                onKeyDown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pin(); } },
                onClick: pin
              },
                // Solid Ribbon Path
                h('path', {
                  d: dRibbon,
                  fill: 'url(#grad_' + r.id + ')',
                  stroke: isActive && activeInspect ? 'rgba(23,23,22,0.35)' : 'none',
                  strokeWidth: 0.8
                }),

                // Animated Live Flow Stream Particles (Center spine)
                showStreams[0] && isActive ? h('path', {
                  d: dSpline,
                  fill: 'none',
                  stroke: 'rgba(23,23,22,0.4)',
                  strokeWidth: Math.max(1, Math.min(2.5, r.count * 0.15)),
                  className: 'crm-flow-stream pointer-events-none'
                }) : null
              );
            })
          ),

          // ── Stage 1 Node (Pool) ────────────────────────────────────────
          h('g', {
            className: 'cursor-pointer',
            style: { opacity: isNodeActive('pool') ? 1 : 0.25 },
            tabIndex: 0,
            role: 'button',
            'aria-label': graph.stage1Node.name + ', ' + graph.stage1Node.count + ' contacts. Press Enter to pin.',
            onMouseEnter: function () { hoverItem[1]({ kind: 'node', id: 'pool', name: graph.stage1Node.name, color: graph.stage1Node.color, count: graph.stage1Node.count }) },
            onMouseLeave: function () { hoverItem[1](null) },
            onFocus: function () { hoverItem[1]({ kind: 'node', id: 'pool', name: graph.stage1Node.name, color: graph.stage1Node.color, count: graph.stage1Node.count }) },
            onBlur: function () { hoverItem[1](null) },
            onKeyDown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.currentTarget.dispatchEvent(new MouseEvent('click', { bubbles: true })); } },
            onClick: function () {
              if (pinnedItem[0] && pinnedItem[0].id === 'pool') pinnedItem[1](null);
              else pinnedItem[1]({ kind: 'node', id: 'pool', name: graph.stage1Node.name, color: graph.stage1Node.color, count: graph.stage1Node.count });
            }
          },
            h('rect', {
              x: graph.stage1Node.x,
              y: graph.stage1Node.y,
              width: NODE_W,
              height: graph.stage1Node.height,
              rx: 4,
              fill: graph.stage1Node.color,
              stroke: isNodeActive('pool') && activeInspect ? '#171716' : 'none',
              strokeWidth: 1.5
            }),
            h('text', {
              x: graph.stage1Node.x + NODE_W + 10,
              y: graph.stage1Node.y + 26,
              fill: '#171716',
              fontSize: '11px',
              fontWeight: '600',
              style: { paintOrder: 'stroke', stroke: '#ffffff', strokeWidth: 3, strokeLinejoin: 'round' }
            }, graph.stage1Node.short),
            h('text', {
              x: graph.stage1Node.x + NODE_W + 10,
              y: graph.stage1Node.y + 42,
              fill: '#64645e',
              fontSize: '10px',
              fontFamily: 'var(--font-mono, monospace)',
              fontWeight: '500',
              style: { paintOrder: 'stroke', stroke: '#ffffff', strokeWidth: 3, strokeLinejoin: 'round' }
            }, graph.stage1Node.count + ' Contacts')
          ),

          // ── Stage 2 Nodes (Tiers) ──────────────────────────────────────
          h('g', { className: 'stage2-nodes' },
            graph.stage2Nodes.map(function (n) {
              var isActive = isNodeActive(n.id);
              return h('g', {
                key: n.id,
                className: 'cursor-pointer',
                style: { opacity: isActive ? 1 : 0.25 },
                tabIndex: 0,
                role: 'button',
                'aria-label': n.name + ', ' + n.count + ' contacts. Press Enter to pin.',
                onMouseEnter: function () { hoverItem[1]({ kind: 'node', id: n.id, name: n.name, short: n.short, color: n.color, count: n.count }) },
                onMouseLeave: function () { hoverItem[1](null) },
                onFocus: function () { hoverItem[1]({ kind: 'node', id: n.id, name: n.name, short: n.short, color: n.color, count: n.count }) },
                onBlur: function () { hoverItem[1](null) },
                onKeyDown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.currentTarget.dispatchEvent(new MouseEvent('click', { bubbles: true })); } },
                onClick: function () {
                  if (pinnedItem[0] && pinnedItem[0].id === n.id) pinnedItem[1](null);
                  else pinnedItem[1]({ kind: 'node', id: n.id, name: n.name, short: n.short, color: n.color, count: n.count });
                }
              },
                h('rect', {
                  x: n.x,
                  y: n.y,
                  width: NODE_W,
                  height: n.height,
                  rx: 4,
                  fill: n.color,
                  stroke: isActive && activeInspect ? '#171716' : 'none',
                  strokeWidth: 1.5
                }),
                h('text', {
                  x: n.x + NODE_W + 10,
                  y: n.y + n.height / 2 - 3,
                  fill: '#171716',
                  fontSize: '11px',
                  fontWeight: '500',
                  style: { paintOrder: 'stroke', stroke: '#ffffff', strokeWidth: 3, strokeLinejoin: 'round' }
                }, n.short),
                h('text', {
                  x: n.x + NODE_W + 10,
                  y: n.y + n.height / 2 + 11,
                  fill: '#64645e',
                  fontSize: '9.5px',
                  fontFamily: 'var(--font-mono, monospace)'
                }, n.count + ' (' + Math.round((n.count / (graph.totalContacts || 1)) * 100) + '%)')
              );
            })
          ),

          // ── Stage 3 Nodes (Outreach Lifecycle) ─────────────────────────
          h('g', { className: 'stage3-nodes' },
            graph.stage3Nodes.map(function (n) {
              var isActive = isNodeActive(n.id);
              return h('g', {
                key: n.id,
                className: 'cursor-pointer',
                style: { opacity: isActive ? 1 : 0.25 },
                tabIndex: 0,
                role: 'button',
                'aria-label': n.name + ', ' + n.count + ' contacts. Press Enter to pin.',
                onMouseEnter: function () { hoverItem[1]({ kind: 'node', id: n.id, name: n.name, short: n.short, color: n.color, count: n.count }) },
                onMouseLeave: function () { hoverItem[1](null) },
                onFocus: function () { hoverItem[1]({ kind: 'node', id: n.id, name: n.name, short: n.short, color: n.color, count: n.count }) },
                onBlur: function () { hoverItem[1](null) },
                onKeyDown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.currentTarget.dispatchEvent(new MouseEvent('click', { bubbles: true })); } },
                onClick: function () {
                  if (pinnedItem[0] && pinnedItem[0].id === n.id) pinnedItem[1](null);
                  else pinnedItem[1]({ kind: 'node', id: n.id, name: n.name, short: n.short, color: n.color, count: n.count });
                }
              },
                h('rect', {
                  x: n.x,
                  y: n.y,
                  width: NODE_W,
                  height: n.height,
                  rx: 4,
                  fill: n.color,
                  stroke: isActive && activeInspect ? '#171716' : 'none',
                  strokeWidth: 1.5
                }),
                h('text', {
                  x: n.x + NODE_W + 10,
                  y: n.y + n.height / 2 - 3,
                  fill: '#171716',
                  fontSize: '10.5px',
                  fontWeight: '500',
                  style: { paintOrder: 'stroke', stroke: '#ffffff', strokeWidth: 3, strokeLinejoin: 'round' }
                }, n.short),
                h('text', {
                  x: n.x + NODE_W + 10,
                  y: n.y + n.height / 2 + 11,
                  fill: '#64645e',
                  fontSize: '9px',
                  fontFamily: 'var(--font-mono, monospace)',
                  style: { paintOrder: 'stroke', stroke: '#ffffff', strokeWidth: 3, strokeLinejoin: 'round' }
                }, n.count + ' (' + Math.round((n.count / (graph.totalContacts || 1)) * 100) + '%)')
              );
            })
          ),

          // ── Stage 4 Nodes (Conversions) ────────────────────────────────
          h('g', { className: 'stage4-nodes' },
            graph.stage4Nodes.map(function (n) {
              var isActive = isNodeActive(n.id);
              return h('g', {
                key: n.id,
                className: 'cursor-pointer',
                style: { opacity: isActive ? 1 : 0.25 },
                tabIndex: 0,
                role: 'button',
                'aria-label': n.name + ', ' + n.count + ' contacts. Press Enter to pin.',
                onMouseEnter: function () { hoverItem[1]({ kind: 'node', id: n.id, name: n.name, short: n.short, color: n.color, count: n.count }) },
                onMouseLeave: function () { hoverItem[1](null) },
                onFocus: function () { hoverItem[1]({ kind: 'node', id: n.id, name: n.name, short: n.short, color: n.color, count: n.count }) },
                onBlur: function () { hoverItem[1](null) },
                onKeyDown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.currentTarget.dispatchEvent(new MouseEvent('click', { bubbles: true })); } },
                onClick: function () {
                  if (pinnedItem[0] && pinnedItem[0].id === n.id) pinnedItem[1](null);
                  else pinnedItem[1]({ kind: 'node', id: n.id, name: n.name, short: n.short, color: n.color, count: n.count });
                }
              },
                h('rect', {
                  x: n.x,
                  y: n.y,
                  width: NODE_W,
                  height: n.height,
                  rx: 4,
                  fill: n.color,
                  stroke: isActive && activeInspect ? '#171716' : 'none',
                  strokeWidth: 1.5
                }),
                h('text', {
                  x: n.x + NODE_W + 10,
                  y: n.y + n.height / 2 - 3,
                  fill: '#171716',
                  fontSize: '10.5px',
                  fontWeight: '500',
                  style: { paintOrder: 'stroke', stroke: '#ffffff', strokeWidth: 3, strokeLinejoin: 'round' }
                }, n.short),
                h('text', {
                  x: n.x + NODE_W + 10,
                  y: n.y + n.height / 2 + 11,
                  fill: '#64645e',
                  fontSize: '9px',
                  fontFamily: 'var(--font-mono, monospace)',
                  style: { paintOrder: 'stroke', stroke: '#ffffff', strokeWidth: 3, strokeLinejoin: 'round' }
                }, n.count + ' (' + Math.round((n.count / (graph.totalContacts || 1)) * 100) + '%)')
              );
            })
          )
        ),

        // ── Slide-Over Contact Inspection Drawer ──────────────────────────
        pinnedItem[0] ? h('aside', {
          className: 'crm-flow-drawer absolute top-0 right-0 bottom-0 w-80 sm:w-96 bg-surface-800 border-l border-surface-600 z-50 flex flex-col pointer-events-auto',
          style: { boxShadow: 'var(--shadow-float)' },
          'data-no-pan': 'true',
          onPointerDown: function (e) { e.stopPropagation(); },
          onClick: function (e) { e.stopPropagation(); }
        },
          // Drawer Header
          h('div', { className: 'p-4 border-b border-surface-600 bg-surface-950 flex items-start justify-between gap-3 shrink-0' },
            h('div', { className: 'min-w-0 flex-1' },
              h('div', { className: 'flex items-center gap-2 mb-1' },
                pinnedItem[0].color ? h('div', { className: 'w-2.5 h-2.5 rounded-full shrink-0', style: { background: pinnedItem[0].color } }) : null,
                h('h3', { className: 'text-xs font-medium text-surface-100 truncate' },
                  pinnedItem[0].kind === 'node' ? 'Selected stage' : 'Selected flow'
                )
              ),
              h('div', { className: 'text-sm font-semibold text-surface-100 truncate' }, pinnedItem[0].name || pinnedItem[0].short || 'Selected Stream'),
              h('div', { className: 'text-[11px] text-surface-400 font-mono mt-0.5' },
                drawerContacts.length + ' contacts (' + Math.round((drawerContacts.length / (graph.totalContacts || 1)) * 100) + '% of pool)'
              )
            ),
            h('button', {
              className: 'p-1.5 rounded-md text-surface-400 hover:text-surface-100 hover:bg-surface-700 shrink-0',
              title: 'Close Drawer (Esc)',
              'aria-label': 'Close drawer',
              onClick: function () { pinnedItem[1](null); }
            }, h(Icon, { name: 'x', className: 'w-4 h-4' }))
          ),

          // Drawer Search Bar
          drawerContacts.length > 3 ? h('div', { className: 'px-3 py-2 border-b border-surface-600 bg-surface-900 shrink-0' },
            h('div', { className: 'relative' },
              h('input', {
                type: 'text',
                inputMode: 'search',
                placeholder: 'Filter by name, company, or role...',
                value: drawerSearch[0],
                onChange: function (e) { drawerSearch[1](e.target.value); },
                className: 'w-full pl-7 pr-7 py-1.5 text-xs bg-surface-800 border border-surface-600 rounded-md text-surface-100 placeholder:text-surface-400 focus:outline-none focus:border-brand-500'
              }),
              h(Icon, { name: 'search', className: 'w-3.5 h-3.5 text-surface-400 absolute left-2 top-1/2 -translate-y-1/2' }),
              drawerSearch[0] ? h('button', {
                'aria-label': 'Clear drawer search',
                className: 'absolute right-2 top-1/2 -translate-y-1/2 text-surface-400 hover:text-surface-300 text-xs',
                onClick: function () { drawerSearch[1](''); }
              }, '✕') : null
            )
          ) : null,

          // Contact Card Scroll List
          h('div', { className: 'flex-1 overflow-y-auto p-3 space-y-2' },
            filteredDrawerContacts.length === 0 ? h('div', {
              className: 'h-40 flex flex-col items-center justify-center text-center p-4 text-xs text-surface-400 border border-dashed border-surface-600 rounded-[10px]'
            },
              h(Icon, { name: 'users', className: 'w-6 h-6 text-surface-400 mb-2' }),
              h('div', null, drawerContacts.length === 0 ? 'No contacts flowing through this stream.' : 'No contacts match "' + drawerSearch[0] + '"')
            ) :
            filteredDrawerContacts.map(function (c) {
              var tm = (typeof TIER_META !== 'undefined' && TIER_META[c.tier]) ? TIER_META[c.tier] : { short: 'T' + (c.tier || 3), badge: 'bg-surface-800 text-surface-300' };
              var sm = (typeof STATUS_META !== 'undefined' && STATUS_META[c.status]) ? STATUS_META[c.status] : { label: c.status || 'not_contacted', bg: 'bg-surface-800 text-surface-400' };

              return h('div', {
                key: c.id,
                className: 'p-3 rounded-[10px] bg-surface-850 hover:bg-surface-800 border border-surface-600 hover:border-surface-600 transition-colors cursor-pointer group flex flex-col gap-1.5',
                tabIndex: 0,
                role: 'button',
                'aria-label': 'Open contact ' + (c.name || 'Unnamed Contact'),
                onKeyDown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.currentTarget.dispatchEvent(new MouseEvent('click', { bubbles: true })); } },
                onClick: function () {
                  if (isFullscreen[0]) {
                    isFullscreen[1](false);
                    try {
                      if (typeof document !== 'undefined' && document.fullscreenElement && document.exitFullscreen) {
                        document.exitFullscreen();
                      }
                    } catch (err) {}
                  }
                  if (onOpenDossier) onOpenDossier(c);
                }
              },
                // Line 1: Name and Badges
                h('div', { className: 'flex items-center justify-between gap-2' },
                  h('span', { className: 'text-xs font-semibold text-surface-100 group-hover:text-brand-500 transition-colors truncate' }, c.name || 'Unnamed Contact'),
                  h('div', { className: 'flex items-center gap-1.5 shrink-0' },
                    h('span', { className: 'text-[11px] px-1.5 py-0.5 rounded font-mono font-medium border ' + tm.badge }, tm.short),
                    h('span', { className: 'inline-flex items-center gap-1.5 text-[11px] px-1.5 py-0.5 rounded border ' + sm.bg },
                      h('span', { className: 'w-1.5 h-1.5 rounded-full shrink-0 ' + sm.dot }),
                      sm.label)
                  )
                ),

                // Line 2: Role & Company
                h('div', { className: 'text-[11px] text-surface-400 truncate flex items-center gap-1' },
                  c.company ? h('span', { className: 'text-surface-300 font-medium' }, c.company) : null,
                  c.company && c.role ? h('span', { className: 'text-surface-400' }, '·') : null,
                  c.role ? h('span', { className: 'text-surface-400 truncate' }, c.role) : null
                ),

                // Line 3: Actions row
                h('div', { className: 'pt-1.5 mt-0.5 border-t border-surface-600 flex items-center justify-between text-[12px]' },
                  h('span', { className: 'text-brand-500 group-hover:underline flex items-center gap-1' },
                    'Open contact',
                    h(Icon, { name: 'external', className: 'w-2.5 h-2.5' })
                  ),
                  c.linkedinUrl ? h('a', {
                    href: c.linkedinUrl,
                    target: '_blank',
                    rel: 'noopener noreferrer',
                    className: 'text-surface-400 hover:text-surface-300 flex items-center gap-1',
                    onClick: function (e) { e.stopPropagation(); }
                  },
                    'LinkedIn',
                    h(Icon, { name: 'external', className: 'w-2.5 h-2.5' })
                  ) : null
                )
              );
            })
          ),

          // Drawer Footer
          h('div', { className: 'px-4 py-2 border-t border-surface-600 bg-surface-950 flex items-center justify-between text-[11px] text-surface-400 font-mono shrink-0' },
            h('span', null, filteredDrawerContacts.length + ' of ' + drawerContacts.length + ' listed'),
            h('span', { className: 'text-[12px] text-surface-400' }, 'Press Esc to close')
          )
        ) : null
      )
    );
  }

  // Export to global scope
  if (typeof window !== "undefined") {
    window.PipelineFlowView = PipelineFlowView;
  }


/* ===== Code War — Blockly blocks, toolbox levels, editor ===== */
'use strict';

const Editor = (() => {
  const C_ACTION = '#4C97FF';  // aim / power  (Scratch motion blue)
  const C_FIRE   = '#FF7A1A';  // fire!
  const C_CTRL   = '#FFAB19';  // repeat       (Scratch control orange)
  const C_SENSE  = '#5CB1D6';  // wind / distance (Scratch sensing cyan)

  const ORDER_ATOMIC = (Blockly.JavaScript && Blockly.JavaScript.ORDER_ATOMIC) || 99;

  /* ---------------- dark theme — Catppuccin Mocha chrome ---------------- */

  const theme = Blockly.Theme.defineTheme('codewar', {
    base: Blockly.Themes.Zelos,
    componentStyles: {
      workspaceBackgroundColour: '#1e1e2e', // mocha base
      toolboxBackgroundColour: '#181825',   // mocha mantle
      toolboxForegroundColour: '#a6adc8',   // subtext0
      flyoutBackgroundColour: '#181825',    // mantle
      flyoutForegroundColour: '#cdd6f4',    // text
      scrollbarColour: '#45475a',           // surface1
      scrollbarOpacity: 0.7,
      insertionMarkerColour: '#f9e2af',     // yellow
      insertionMarkerOpacity: 0.85,
      cursorColour: '#f9e2af',
      markerColour: '#f9e2af',
      selectedGlowColour: '#89b4fa',        // blue
    },
    fontStyle: {
      family: '-apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
      weight: '600',
      size: 13,
    },
  });

  /* ---------------- block definitions ---------------- */

  Blockly.Blocks['codewar_aim'] = {
    init() {
      this.appendValueInput('ANGLE').appendField('aim').setCheck('Number').appendField('°');
      this.setInputsInline(true);
      this.setPreviousStatement(true);
      this.setNextStatement(true);
      this.setColour(C_ACTION);
      this.setTooltip('0° = flat towards the enemy, 90° = straight up');
    }
  };

  Blockly.Blocks['codewar_power'] = {
    init() {
      this.appendValueInput('POWER').appendField('power').setCheck('Number');
      this.setInputsInline(true);
      this.setPreviousStatement(true);
      this.setNextStatement(true);
      this.setColour(C_ACTION);
      this.setTooltip('How hard to fire: 1 (weak) to 100 (strong)');
    }
  };

  Blockly.Blocks['codewar_change_aim'] = {
    init() {
      this.appendValueInput('DELTA').appendField('change aim by').setCheck('Number');
      this.setInputsInline(true);
      this.setPreviousStatement(true);
      this.setNextStatement(true);
      this.setColour(C_ACTION);
      this.setTooltip('Add to the current aim (use a negative number to aim lower)');
    }
  };

  Blockly.Blocks['codewar_change_power'] = {
    init() {
      this.appendValueInput('DELTA').appendField('change power by').setCheck('Number');
      this.setInputsInline(true);
      this.setPreviousStatement(true);
      this.setNextStatement(true);
      this.setColour(C_ACTION);
      this.setTooltip('Add to the current power (use a negative number for a softer shot)');
    }
  };

  Blockly.Blocks['codewar_fire'] = {
    init() {
      this.appendDummyInput().appendField('fire! 💥');
      this.setPreviousStatement(true);
      this.setNextStatement(true);
      this.setColour(C_FIRE);
      this.setTooltip('Shoot with the current aim and power');
    }
  };

  Blockly.Blocks['codewar_repeat'] = {
    init() {
      this.appendDummyInput().appendField('repeat').appendField(
        new Blockly.FieldNumber(3, 0, 20, 1), 'TIMES').appendField('times');
      this.appendStatementInput('DO').appendField('do');
      this.setPreviousStatement(true);
      this.setNextStatement(true);
      this.setColour(C_CTRL);
      this.setTooltip('Do the blocks inside up to 20 times');
    }
  };

  Blockly.Blocks['codewar_wind'] = {
    init() {
      this.appendDummyInput().appendField('🌬️ wind');
      this.setOutput(true, 'Number');
      this.setColour(C_SENSE);
      this.setTooltip('The wind right now: negative = blows left, positive = blows right');
    }
  };

  Blockly.Blocks['codewar_distance'] = {
    init() {
      this.appendDummyInput().appendField('↔ distance to enemy');
      this.setOutput(true, 'Number');
      this.setColour(C_SENSE);
      this.setTooltip('How far away the enemy catapult is');
    }
  };

  /* ---------------- JS generators ---------------- */

  const JS = Blockly.JavaScript;
  function reg(type, fn) {
    if (JS && JS.forBlock) JS.forBlock[type] = fn;
    if (JS) JS[type] = fn; // legacy fallback
  }

  reg('codewar_aim', (b, g) =>
    `__setAim(${g.valueToCode(b, 'ANGLE', ORDER_ATOMIC) || '45'});\n`);
  reg('codewar_power', (b, g) =>
    `__setPower(${g.valueToCode(b, 'POWER', ORDER_ATOMIC) || '50'});\n`);
  reg('codewar_change_aim', (b, g) =>
    `__setAim(__aim + (${g.valueToCode(b, 'DELTA', ORDER_ATOMIC) || '0'}));\n`);
  reg('codewar_change_power', (b, g) =>
    `__setPower(__pow + (${g.valueToCode(b, 'DELTA', ORDER_ATOMIC) || '0'}));\n`);
  reg('codewar_fire', () => `await __fire();\n`);
  reg('codewar_repeat', (b, g) => {
    const n = Number(b.getFieldValue('TIMES')) || 0;
    const body = g.statementToCode(b, 'DO');
    return `for (let __i = 0, __n = Math.min(20, Math.max(0, ${n})); __i < __n; __i++) {\n${body}}\n`;
  });
  reg('codewar_wind', () => ['__wind()', ORDER_ATOMIC]);
  reg('codewar_distance', () => ['__distance()', ORDER_ATOMIC]);

  /* ---------------- toolbox ---------------- */

  const shadow = (type, num) => ({ shadow: { type: 'math_number', fields: { NUM: num } } });

  function buildToolbox(level) {
    const contents = [];

    contents.push({
      kind: 'category', name: '🎯 Actions', contents: [
        { kind: 'block', type: 'codewar_aim', inputs: { ANGLE: shadow('math_number', 45) } },
        { kind: 'block', type: 'codewar_power', inputs: { POWER: shadow('math_number', 50) } },
        ...(level >= 2 ? [
          { kind: 'block', type: 'codewar_change_aim', inputs: { DELTA: shadow('math_number', -5) } },
          { kind: 'block', type: 'codewar_change_power', inputs: { DELTA: shadow('math_number', 10) } },
        ] : []),
        { kind: 'block', type: 'codewar_fire' },
      ]
    });

    if (level >= 2) {
      contents.push({
        kind: 'category', name: '🔁 Control', contents: [
          { kind: 'block', type: 'codewar_repeat' },
        ]
      });
    }

    if (level >= 3) {
      contents.push({ kind: 'category', name: '📦 Variables', custom: 'VARIABLE' });
      contents.push({
        kind: 'category', name: '🔢 Math', contents: [
          { kind: 'block', type: 'math_number' },
          { kind: 'block', type: 'math_arithmetic', inputs: { A: shadow('math_number', 0), B: shadow('math_number', 0) } },
          { kind: 'block', type: 'math_single', inputs: { NUM: shadow('math_number', 0) } },
        ]
      });
      contents.push({
        kind: 'category', name: '🌬️ Sensing', contents: [
          { kind: 'block', type: 'codewar_wind' },
          { kind: 'block', type: 'codewar_distance' },
        ]
      });
    }

    if (level >= 4) {
      contents.push({
        kind: 'category', name: '❓ Logic', contents: [
          {
            kind: 'block', type: 'controls_if', extraState: { hasElse: true },
            inputs: { IF0: { shadow: { type: 'logic_compare', fields: { OP: 'GT' } } } },
          },
          { kind: 'block', type: 'logic_compare', inputs: { A: shadow('math_number', 0), B: shadow('math_number', 0) } },
          { kind: 'block', type: 'logic_operation' },
          { kind: 'block', type: 'logic_boolean' },
        ]
      });
    }

    return { kind: 'categoryToolbox', contents };
  }

  /* ---------------- example programs (serialized workspaces) ---------------- */

  const EXAMPLES = {
    1: { blocks: { languageVersion: 0, blocks: [
      { type: 'codewar_aim', inputs: { ANGLE: shadow('math_number', 45) },
        next: { block: { type: 'codewar_power', inputs: { POWER: shadow('math_number', 75) },
          next: { block: { type: 'codewar_fire' } } } } },
    ] } },

    2: { blocks: { languageVersion: 0, blocks: [
      { type: 'codewar_aim', inputs: { ANGLE: shadow('math_number', 55) },
        next: { block: { type: 'codewar_power', inputs: { POWER: shadow('math_number', 80) },
          next: { block: { type: 'codewar_repeat', fields: { TIMES: 3 },
            inputs: { DO: { block: { type: 'codewar_fire',
              next: { block: { type: 'codewar_change_power', inputs: { DELTA: shadow('math_number', -10) } } } } } } } } } } },
    ] } },

    3: { variables: [{ id: 'cv1', name: 'shotPower' }], blocks: { languageVersion: 0, blocks: [
      { type: 'variables_set', fields: { VAR: { id: 'cv1', name: 'shotPower' } },
        inputs: { VALUE: { block: { type: 'math_arithmetic', fields: { OP: 'DIVIDE' },
          inputs: { A: { block: { type: 'codewar_distance' } }, B: shadow('math_number', 7.5) } } } },
        next: { block: { type: 'codewar_power', inputs: { POWER: { block: { type: 'variables_get', fields: { VAR: { id: 'cv1', name: 'shotPower' } } } } },
          next: { block: { type: 'codewar_aim', inputs: { ANGLE: shadow('math_number', 45) },
            next: { block: { type: 'codewar_fire' } } } } } } },
    ] } },

    4: { blocks: { languageVersion: 0, blocks: [
      { type: 'controls_if', extraState: { hasElse: true },
        inputs: {
          IF0: { block: { type: 'logic_compare', fields: { OP: 'GT' },
            inputs: { A: { block: { type: 'codewar_wind' } }, B: shadow('math_number', 0) } } },
          DO0: { block: { type: 'codewar_aim', inputs: { ANGLE: shadow('math_number', 42) } } },
          ELSE: { block: { type: 'codewar_aim', inputs: { ANGLE: shadow('math_number', 48) } } },
        },
        next: { block: { type: 'codewar_power', inputs: { POWER: shadow('math_number', 78) },
          next: { block: { type: 'codewar_fire' } } } } },
    ] } },
  };

  /* ---------------- editor ---------------- */

  let ws = null;
  let hostEl = null;
  let onChangeCb = null;

  function init(host, onChange) {
    hostEl = host;
    onChangeCb = onChange;
    hintEl = document.getElementById('wsHint');
    const opts = {
      toolbox: buildToolbox(1),
      trashcan: true,
      scrollbars: true,
      zoom: { controls: true, wheel: true, startScale: 0.85, maxScale: 1.4, minScale: 0.4, scaleSpeed: 1.1 },
      grid: { spacing: 24, length: 3, colour: '#313244', snap: true },
      renderer: 'zelos',
      theme,
    };
    try {
      ws = Blockly.inject(host, opts);
    } catch (e) {
      delete opts.renderer;
      ws = Blockly.inject(host, opts);
    }
    ws.addChangeListener((e) => {
      if (e.isUiEvent) return;
      if (onChangeCb) onChangeCb();
    });
    ws.addChangeListener((e) => {
      if (e.type === 'create' || e.type === 'delete' || e.type === 'move' || e.type === 'end_drag') updateHint();
    });
    setTimeout(tintToolbox, 0);
    setTimeout(updateHint, 0);
    window.addEventListener('resize', () => Blockly.svgResize(ws));
    return ws;
  }

  function centerView() {
    try {
      const top = ws.getTopBlocks(true)[0];
      if (top) ws.centerOnBlock(top.id);
    } catch (e) { /* not rendered yet */ }
  }

  /* Scratch-style: give every toolbox category its own colour pill */
  const CAT_COLORS = {
    '🎯': '#4c97ff', // actions — blue
    '🔁': '#ffab19', // control — orange
    '📦': '#ff8c1a', // variables — red-orange
    '🔢': '#59c059', // math — green
    '🌬': '#5cb1d6', // sensing — cyan
    '❓': '#9966ff', // logic — purple
  };

  function tintToolbox() {
    if (!hostEl) return;
    hostEl.querySelectorAll('.blocklyToolboxCategoryContainer').forEach((row) => {
      const label = row.querySelector('.blocklyToolboxCategoryLabel');
      if (!label) return;
      // strip variation selectors so 🌬️ matches 🌬
      const emoji = label.textContent.trim().split(/\s/)[0].replace(/\uFE0F/g, '');
      const c = CAT_COLORS[emoji];
      if (c) row.style.setProperty('--cat', c);
    });
  }

  /* friendly hint shown when the workspace is empty */
  let hintEl = null;
  function updateHint() {
    if (hintEl && ws) {
      hintEl.classList.toggle('show', ws.getTopBlocks(false).length === 0);
    }
  }

  return {
    init,
    get ws() { return ws; },
    setLevel(n) { if (ws) { ws.updateToolbox(buildToolbox(n)); setTimeout(tintToolbox, 0); } },
    getCode() { return Blockly.JavaScript.workspaceToCode(ws); },
    clear() { if (ws) { ws.clear(); updateHint(); } },
    save() { return Blockly.serialization.workspaces.save(ws); },
    load(state) { if (ws) { ws.clear(); if (state) Blockly.serialization.workspaces.load(state, ws); centerView(); updateHint(); } },
    loadExample(level) {
      if (ws && EXAMPLES[level]) {
        ws.clear();
        Blockly.serialization.workspaces.load(EXAMPLES[level], ws);
        centerView();
        updateHint();
      }
    },
    setLocked(b) { if (hostEl) hostEl.classList.toggle('locked', b); },
    /* peek at the first aim / power numbers for the on-screen indicator */
    peek() {
      let aim = 45, pow = 50;
      if (!ws) return { aim, pow };
      const blocks = ws.getAllBlocks(false);
      const numIn = (block, name) => {
        if (!block) return null;
        const inp = block.getInput(name);
        const target = inp && inp.connection && inp.connection.targetBlock();
        if (target && target.type === 'math_number') return target.getFieldValue('NUM');
        return null;
      };
      const a = numIn(blocks.find((b) => b.type === 'codewar_aim'), 'ANGLE');
      const p = numIn(blocks.find((b) => b.type === 'codewar_power'), 'POWER');
      if (typeof a === 'number') aim = a;
      if (typeof p === 'number') pow = p;
      return { angle: aim, power: pow };
    },
  };
})();

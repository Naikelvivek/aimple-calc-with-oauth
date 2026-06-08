/* =========================================================
   CALCULATOR MODULE — Expression evaluator + UI
   ========================================================= */

"use strict";

/* ── State ── */
let calcState = {
  current:    '0',
  expression: '',
  hasResult:  false,
  justCalc:   false,
};

/* ── DOM refs (populated on init) ── */
let displayCurrent, displayHistory;

/* ── Helpers ── */
function updateDisplay() {
  if (!displayCurrent) return;

  displayCurrent.textContent = calcState.current;
  displayHistory.textContent  = calcState.expression;

  const len = calcState.current.length;
  displayCurrent.className = 'display-current' +
    (len > 14 ? ' xsmall' : len > 9 ? ' small' : '');
}

function appendToDisplay(value) {
  if (calcState.justCalc) {
    // After a result, digits start fresh; operators continue expression
    if (!isNaN(value) || value === '.') {
      calcState.current    = '';
      calcState.expression = '';
    }
    calcState.justCalc = false;
  }

  if (value === '.') {
    const parts = calcState.current.split(/[\+\-\*\/]/);
    const last  = parts[parts.length - 1];
    if (last.includes('.')) return; // already has decimal
    if (calcState.current === '0' || calcState.current === '') {
      calcState.current += '0.';
    } else {
      calcState.current += '.';
    }
  } else if (!isNaN(value)) {
    if (calcState.current === '0' && value !== '.') {
      calcState.current = value;
    } else {
      calcState.current += value;
    }
  } else {
    // Operator
    calcState.current += value;
  }

  updateDisplay();
}

function clearAll() {
  calcState = { current: '0', expression: '', hasResult: false, justCalc: false };
  updateDisplay();
}

function clearEntry() {
  calcState.current = calcState.current.slice(0, -1) || '0';
  updateDisplay();
}

function toggleSign() {
  if (calcState.current === '0') return;
  calcState.current = calcState.current.startsWith('-')
    ? calcState.current.slice(1)
    : '-' + calcState.current;
  updateDisplay();
}

function percentage() {
  try {
    const val = parseFloat(calcState.current);
    if (!isNaN(val)) {
      calcState.current = String(val / 100);
      updateDisplay();
    }
  } catch {}
}

/** Safe expression evaluator — replaces × ÷ then uses Function */
function calculate() {
  let expr = calcState.current
    .replace(/×/g, '*')
    .replace(/÷/g, '/');

  // Reject dangerous patterns
  if (/[^0-9+\-*/().e% ]/.test(expr)) {
    showError('Invalid expression');
    return;
  }

  // Trim trailing operator
  expr = expr.replace(/[+\-*/.]+$/, '');

  try {
    // eslint-disable-next-line no-new-func
    const result = Function('"use strict"; return (' + expr + ')')();

    if (!isFinite(result)) {
      calcState.expression = calcState.current + ' =';
      calcState.current    = 'Cannot ÷ by 0';
      calcState.justCalc   = true;
    } else {
      const formatted = Number.isInteger(result)
        ? String(result)
        : parseFloat(result.toPrecision(12)).toString();

      calcState.expression = calcState.current + ' =';
      calcState.current    = formatted;
      calcState.hasResult  = true;
      calcState.justCalc   = true;
    }
    updateDisplay();
  } catch {
    showError('Syntax error');
  }
}

function showError(msg) {
  calcState.expression = calcState.current;
  calcState.current    = msg;
  calcState.justCalc   = true;
  updateDisplay();
}

/* ── Ripple effect ── */
function addRipple(btn, e) {
  const rect = btn.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height);
  const x = e.clientX - rect.left - size / 2;
  const y = e.clientY - rect.top  - size / 2;
  const circle = document.createElement('span');
  circle.classList.add('ripple-circle');
  circle.style.cssText = `width:${size}px;height:${size}px;left:${x}px;top:${y}px`;
  btn.appendChild(circle);
  circle.addEventListener('animationend', () => circle.remove());
}

/* ── Build the button grid ── */
const BUTTONS = [
  // row 1
  { label: 'AC',  id: 'btn-ac',   cls: 'btn-clear',  action: 'ac'  },
  { label: '+/−', id: 'btn-sign', cls: 'btn-util',   action: 'sign'},
  { label: '%',   id: 'btn-pct',  cls: 'btn-util',   action: 'pct' },
  { label: '÷',   id: 'btn-div',  cls: 'btn-op',     action: '/'   },
  // row 2
  { label: '7',   id: 'btn-7',    cls: 'btn-num',    action: '7'   },
  { label: '8',   id: 'btn-8',    cls: 'btn-num',    action: '8'   },
  { label: '9',   id: 'btn-9',    cls: 'btn-num',    action: '9'   },
  { label: '×',   id: 'btn-mul',  cls: 'btn-op',     action: '*'   },
  // row 3
  { label: '4',   id: 'btn-4',    cls: 'btn-num',    action: '4'   },
  { label: '5',   id: 'btn-5',    cls: 'btn-num',    action: '5'   },
  { label: '6',   id: 'btn-6',    cls: 'btn-num',    action: '6'   },
  { label: '−',   id: 'btn-sub',  cls: 'btn-op',     action: '-'   },
  // row 4
  { label: '1',   id: 'btn-1',    cls: 'btn-num',    action: '1'   },
  { label: '2',   id: 'btn-2',    cls: 'btn-num',    action: '2'   },
  { label: '3',   id: 'btn-3',    cls: 'btn-num',    action: '3'   },
  { label: '+',   id: 'btn-add',  cls: 'btn-op',     action: '+'   },
  // row 5
  { label: '⌫',   id: 'btn-del',  cls: 'btn-clear',  action: 'del' },
  { label: '0',   id: 'btn-0',    cls: 'btn-num',    action: '0'   },
  { label: '.',   id: 'btn-dot',  cls: 'btn-num',    action: '.'   },
  { label: '=',   id: 'btn-eq',   cls: 'btn-eq',     action: '='   },
];

function buildGrid() {
  const grid = document.getElementById('calc-grid');
  if (!grid) return;

  grid.innerHTML = '';

  BUTTONS.forEach(({ label, id, cls, action }) => {
    const btn = document.createElement('button');
    btn.id        = id;
    btn.className = `calc-btn ${cls}`;
    btn.textContent = label;
    btn.setAttribute('aria-label', label);
    btn.dataset.action = action;

    btn.addEventListener('click', (e) => {
      addRipple(btn, e);
      handleAction(action);
    });

    grid.appendChild(btn);
  });
}

function handleAction(action) {
  switch (action) {
    case 'ac':   clearAll();      break;
    case 'del':  clearEntry();    break;
    case 'sign': toggleSign();    break;
    case 'pct':  percentage();    break;
    case '=':    calculate();     break;
    default:     appendToDisplay(action); break;
  }
}

/* ── Keyboard support ── */
function handleKeyboard(e) {
  // Only active if calculator view is shown
  const calcView = document.getElementById('view-calc');
  if (!calcView || !calcView.classList.contains('active')) return;

  const map = {
    '0':'0','1':'1','2':'2','3':'3','4':'4',
    '5':'5','6':'6','7':'7','8':'8','9':'9',
    '.':'.', '+':'+', '-':'-', '*':'*', '/':'/',
    'Enter':'=', '=':'=',
    'Backspace':'del', 'Delete':'ac', 'Escape':'ac',
    '%':'pct',
  };

  const action = map[e.key];
  if (action) {
    e.preventDefault();
    handleAction(action);
    // Animate matching button
    const btn = document.querySelector(`[data-action="${action}"]`);
    if (btn) {
      btn.classList.add('active-key');
      setTimeout(() => btn.classList.remove('active-key'), 120);
    }
  }
}

/* ── Public API ── */
function initCalculator() {
  displayCurrent = document.getElementById('display-current');
  displayHistory  = document.getElementById('display-history');
  buildGrid();
  clearAll();
  document.removeEventListener('keydown', handleKeyboard);
  document.addEventListener('keydown', handleKeyboard);
}

function resetCalculator() {
  clearAll();
  document.removeEventListener('keydown', handleKeyboard);
}

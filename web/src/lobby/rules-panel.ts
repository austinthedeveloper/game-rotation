// The switches for the house rules.
import { RULES, ruleOn, setRules } from '../party/house-rules.ts';
import { $, el } from '../ui/dom.ts';

const switches = RULES.map(({ id, name, how }) => {
  const state = el('span', { className: 'state' });
  const button = el('button', { id: `rule-${id}` }, el('strong', {}, name, state), el('small', { textContent: how }));
  return { id, button, state };
});

function draw() {
  for (const { id, button, state } of switches) {
    button.ariaPressed = String(ruleOn(id));
    state.textContent = ruleOn(id) ? 'On' : 'Off';
  }
  $('rules-off', 'button').disabled = !RULES.some((r) => ruleOn(r.id));
}

/** @param changed runs when a rule was switched on or off */
export function startRules(changed: () => void) {
  $('rules').replaceChildren(...switches.map((s) => s.button));
  const set = (ids: (typeof RULES)[number]['id'][], on: boolean) => { setRules(ids, on); draw(); changed(); };
  for (const { id, button } of switches) button.onclick = () => set([id], !ruleOn(id));
  $('rules-off').onclick = () => { set(RULES.map((r) => r.id), false); switches[0].button.focus(); }; // it's disabled now
  draw();
}

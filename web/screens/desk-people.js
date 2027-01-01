// The desk: staff. Who works for you, what you offer, whom you would like to steal.
import { h, swap, usd, num, many, numberField, stepper, card, table, list, panel, confirm, explain } from './kit.js';
import { planned, firmName } from './facts.js';
const edu = ['left school early', 'finished school', 'has a trade', 'went to university'];
const skill = s => s < .8 ? 'learning' : s < 1 ? 'able' : s < 1.25 ? 'good' : s < 1.6 ? 'very good' : 'outstanding';
const since = (S, p) => { const m = S.t - p.since; return m < 1 ? 'just started' : m < 12 ? many(m, 'month') : many(Math.floor(m / 12), 'year'); };
export function people(d) {
  const { E, S, me, ctx } = d, f = S.firms[me], staff = E.state.staffOf(S, me), K = E.data, gone = () => new Set(d.plan.fire || []), fired = () => staff.filter(s => gone().has(s.p.id)).length;
  const jobs = () => d.plan.jobs ?? f.jobs, offer = () => d.plan.wage ?? f.wage, out = h('div'), list$ = h('div'), pool = () => S.hh.flatMap(x => x.people.filter(p => !p.job && E.state.canWork(p)).map(p => ({ p, h: x })));
  const min = S.council.minWage || 0, free = pool(), firmsPay = S.people?.market || K.WAGE, limit = 500;
  const step = stepper({ label: 'People you want', value: jobs(), min: 0, max: limit, onInput: v => { d.edit(p => { p.jobs = v; }); draw(); } });
  const wage = numberField({ label: 'Pay you offer, a month', value: offer(), unit: '$', min, max: K.WAGE * 6, step: 5000, dp: 0, onInput: v => { d.edit(p => { p.wage = v; }); draw(); } });
  function draw() {
    const now = staff.length - fired(), want = jobs(), { Z, f: g } = planned(E, S, me, d.plan), cap = E.firms.capacity(Z, g), bill = E.state.staffOf(Z, me).reduce((a, s) => a + s.p.wage, 0), r = want - now;
    const would = free.filter(s => E.people.weigh(S, s.p, s.h, me, E.people.payFor(S, offer(), s.p)).yes).length;
    swap(out, h('p', null, r > 0 ? `You have ${num(now)} and will look for ${num(r)} more. ${free.length ? `${num(would)} of the ${many(free.length, 'person', 'people')} out of work would take this pay.` : 'Nobody is out of work, so they would have to leave another job.'}` : r < 0 ? `${many(-r, 'person', 'people')} will be let go, newest first, with half a month’s pay.` : now ? 'Nobody comes or goes unless they choose to.' : 'It is just you. Your own work is unpaid until you decide to pay yourself.'),
      h('p', null, 'Wages: ', h('b', null, usd(bill)), ` a month. Hours of work, machines counted: `, h('b', null, num(cap.hours)), '.'), h('p.k-soft', null, `Somebody of ordinary skill earns about ${usd(Math.round(firmsPay / 1000) * 1000)}. ${min ? `The lowest wage allowed is ${usd(min)}.` : ''}`));
  }
  function roster() {
    const g = gone(); swap(list$, table({ empty: 'Nobody yet. Say how many people you want, and what you pay.', cols: [
      { name: 'Who', get: s => s.p.name + ' ' + s.h.name }, { name: 'Skill', get: s => skill(s.p.skill) }, { name: 'Here', get: s => since(S, s.p) }, { name: 'Pay', right: true, get: s => { const r = d.plan.raise?.[s.p.id]; return r ? h('b', null, usd(r)) : usd(s.p.wage); } },
      { name: '', right: true, get: s => g.has(s.p.id) ? h('button.k-link', { type: 'button', onclick: () => { d.edit(p => { p.fire = p.fire.filter(x => x !== s.p.id); p.jobs = (p.jobs ?? f.jobs) + 1; }); d.redraw(); } }, 'Keep after all') : h('button.k-link', { type: 'button', onclick: () => person(s) }, 'Change') }], rows: staff }));
  }
  async function person(s) {
    const was = d.plan.raise?.[s.p.id] ?? s.p.wage; let v = was;
    const r = await new Promise(done => { const box = panel(d.el, { title: s.p.name + ' ' + s.h.name, no: 'Leave it', yes: 'Use this pay', body: [list([['Age', num(Math.floor(s.p.age))], ['Skill', skill(s.p.skill)], ['School', edu[s.p.edu] || ''], ['Mood at home', s.h.mood > 70 ? 'happy' : s.h.mood > 50 ? 'fine' : s.h.mood > 35 ? 'worn down' : 'unhappy']]), numberField({ label: 'Pay, a month', value: was, unit: '$', min: s.p.wage, max: K.WAGE * 6, step: 5000, hint: 'Pay can go up, not down. A rise makes people happier and harder to steal.', onInput: x => { v = x; } }), h('button.btn.alt.small', { type: 'button', onclick: e => { done('fire'); e.target.closest('dialog').end(false); } }, `Let ${s.p.name} go`)] }); box.then(done); });
    if (r === 'fire') { if (await confirm(d.el, { title: `Let ${s.p.name} go?`, body: h('p', null, `It costs ${usd(s.p.wage * .5)}, half a month’s pay. ${s.p.name} will not come back to you.`), yes: 'Let them go', danger: true })) { d.edit(p => { p.jobs = Math.max(0, (p.jobs ?? f.jobs) - 1); p.fire = [...new Set([...(p.fire || []), s.p.id])]; if (p.raise) delete p.raise[s.p.id]; }); d.redraw(); } }
    else if (r === true && v > s.p.wage) { d.edit(p => { (p.raise ||= {})[s.p.id] = v; }); d.redraw(); }
  }
  async function poach() {
    const rows = S.hh.flatMap(x => x.people.filter(p => p.job && p.job !== me && E.state.canWork(p)).map(p => ({ p, h: x }))).sort((a, b) => b.p.skill - a.p.skill).slice(0, 40); let who = null; const nameJob = id => S.firms[id] ? firmName(S, id, ctx.names) : E.people.nameOf(S, id);
    const pick = await new Promise(done => { const p = panel(d.el, { title: 'Who would you like?', wide: true, no: 'Nobody', body: [h('p', null, 'The forty most skilled people who work for somebody else.'), table({ cols: [{ name: 'Who', get: s => s.p.name + ' ' + s.h.name }, { name: 'Skill', get: s => skill(s.p.skill) }, { name: 'Works at', get: s => nameJob(s.p.job) }, { name: 'There for', get: s => since(S, s.p) }], rows, onRow: s => { who = s; d.el.querySelector('dialog.k-panel').end(true); } })] }); p.then(done); });
    if (!pick || !who) return; let v = Math.round(E.people.payFor(S, offer(), who.p) / 1000) * 1000; const hint = h('p', { 'aria-live': 'polite' }), tell = () => { const a = E.people.weigh(S, who.p, who.h, me, v); hint.textContent = (a.yes ? 'Word is the answer would be yes. ' : 'Word is the answer would be no. ') + a.why; }; tell();
    if (await panel(d.el, { title: `An offer for ${who.p.name} ${who.h.name}`, body: [numberField({ label: 'Pay, a month', value: v, unit: '$', min: Math.max(min, 100), max: K.WAGE * 6, step: 5000, onInput: x => { v = x; tell(); } }), hint], yes: 'Make the offer', no: 'Don’t' })) { d.edit(p => { p.poach = [...[].concat(p.poach || []).filter(o => o.person !== who.p.id), { person: who.p.id, wage: v }].slice(-5); }); d.redraw(); }
  }
  const offers = [].concat(d.plan.poach || []).map(o => ({ o, w: E.people.findPerson(S, o.person) })).filter(x => x.w); draw(); roster();
  return h('div.cols.two', null, card('Hiring', step, wage, out, h('div.acts', null, h('button.btn.alt.small', { type: 'button', onclick: poach, disabled: offers.length >= 5 }, 'Steal somebody')), offers.map(({ o, w }) => h('p.offer', null, `Offering ${w.p.name} ${w.h.name} ${usd(o.wage)}. `, h('button.k-link', { type: 'button', onclick: () => { d.edit(p => { p.poach = [].concat(p.poach).filter(x => x.person !== o.person); }); d.redraw(); } }, 'Take it back')))), card(`Your people (${staff.length})`, list$));
}

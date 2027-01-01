// Turns a play's text into steps. One line of text is one step.
//   @ set light            set and lighting for the steps that follow
//   H (how): words         a line (a line with no full stop is cut off by the next speaker)
//   > H: words             a direction for one part, or "> both:"
//   ! sound | words | H    a cue, fired by whoever plays H
//   ? P | words | id: button | id: button      a live choice; the play goes on at "# id"
//   => end                 the play ends here
export const smart = t => t.replace(/--/g, '–').replace(/(^|[\s(–—])'(?=(tis|twas|em|twere)\b)/gi, '$1’').replace(/(^|[\s(–—])'/g, '$1‘').replace(/'/g, '’').replace(/(^|[\s(–—])"/g, '$1“').replace(/"/g, '”');
export function parse(play) {
  if (play.steps) return play;
  const steps = [], marks = {}; let set = 'bare', light = 'day', m;
  for (const raw of play.text.split('\n')) {
    const l = raw.trim(); let s; if (!l) continue;
    if (m = l.match(/^@ (\w+) (\w+)/)) { set = m[1]; light = m[2]; continue; }
    if (m = l.match(/^# (\w+)/)) { marks[m[1]] = steps.length; continue; }
    if (l.startsWith('=>')) { steps[steps.length - 1].end = true; continue; }
    if (m = l.match(/^> (\w+): (.*)/)) s = { t: 'do', who: m[1] === 'both' ? null : m[1], text: smart(m[2]) };
    else if (m = l.match(/^! (\w+) \| (.*?) \| (\w)/)) s = { t: 'cue', id: m[1], text: smart(m[2]), who: m[3] };
    else if (m = l.match(/^\? (\w) \| (.*?) \| (\w+): (.*?) \| (\w+): (.*)/)) s = { t: 'ask', who: m[1], text: smart(m[2]), to: [[m[3], m[4]], [m[5], m[6]]] };
    else if (m = l.match(/^(\w)(?: \(([^)]*)\))?: (.*)/)) s = { t: 'say', who: m[1], how: m[2], text: smart(m[3]) };
    else throw new Error(play.id + ': cannot read "' + l + '"');
    if (s.t === 'say' && /[\w’]$/.test(s.text)) s.text += ' –';
    steps.push({ ...s, set, light });
  }
  play.steps = steps; play.marks = marks; return play;
}
export function next(play, i, picks) { const s = play.steps[i]; if (s.end) return -1; if (s.t === 'ask') return play.marks[picks[i]]; return i + 1 < play.steps.length ? i + 1 : -1; }

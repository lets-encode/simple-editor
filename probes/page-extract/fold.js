// Folds the clefs, keys, meters and tempi of earlier bars into the starting <scoreDef> of a cut.
//
// Taken from mei-friend (app/static/lib/speed.js, foldIntoScoreDef() and its helpers, at 61d44152),
// AGPL-3.0 like this repository, with the handling of encoded breaks left out, which the cut has
// no use for. https://github.com/mei-friend/mei-friend

const XML = 'http://www.w3.org/XML/1998/namespace';
const own = (el, prefix) => el.getAttributeNames().filter((a) => a.startsWith(prefix));
const child = (el, names) => el.querySelector(names.map((n) => `:scope > ${n}`).join(', '));

/**
 * @param {Element} node an element from before the cut, with everything in it
 * @param {Element} score the cut's <score>, whose <scoreDef> takes the changes
 * @param {NodeListOf<Element>} staffDefs that scoreDef's <staffDef>s
 * @param {string} version the document's MEI version: key signatures are @keysig from MEI 5 on
 */
export function fold(node, score, staffDefs, version) {
  const selector = 'scoreDef, staffDef, clef, keySig, meterSig, meterSigGrp, tempo';
  const elements = [...node.querySelectorAll(selector)];
  if (node.matches(selector)) elements.unshift(node);
  const all = [...staffDefs];
  const of = (n) => all.filter((sd) => sd.getAttribute('n') === n);
  const around = (el) => of(el.closest('staff, staffDef')?.getAttribute('n') ?? '');

  for (const el of elements) {
    switch (el.localName) {
      case 'scoreDef':
      case 'staffDef': {
        const targets = el.localName === 'scoreDef' ? all : of(el.getAttribute('n') ?? '');
        const key = el.getAttribute('keysig') || el.getAttribute('key.sig') || child(el, ['keySig']);
        if (key) for (const sd of targets) setKey(sd, key, version);
        if (own(el, 'meter.').length || child(el, ['meterSig', 'meterSigGrp'])) for (const sd of targets) setMeter(sd, el);
        if (el.localName === 'scoreDef') copyTempo(el, score);
        // A <clef> in it comes next in document order.
        else if (own(el, 'clef.').length) for (const sd of targets) setClef(sd, el);
        break;
      }
      case 'clef':
        if (!el.hasAttribute('sameas')) for (const sd of around(el)) setClef(sd, el);
        break;
      case 'tempo':
        copyTempo(el, score);
        break;
      default:
        // Those inside a definition or a group are dealt with there.
        if (el.parentElement?.closest('scoreDef, staffDef, meterSigGrp')) break;
        for (const sd of around(el)) (el.localName === 'keySig' ? setKey : setMeter)(sd, el, version);
    }
  }
}

/** A copy without ids, and without what only makes sense where the original stands. */
function stateCopy(el) {
  const copy = el.cloneNode(true);
  for (const e of [copy, ...copy.querySelectorAll('*')]) {
    e.removeAttributeNS(XML, 'id');
    for (const a of ['facs', 'sameas', 'tstamp', 'staff', 'layer', 'cautionary']) e.removeAttribute(a);
  }
  return copy;
}

function drop(staffDef, children, attributes) {
  for (const c of [...staffDef.children]) if (children.includes(c.localName)) c.remove();
  for (const a of attributes) staffDef.removeAttribute(a);
}

function setKey(staffDef, key, version) {
  drop(staffDef, ['keySig'], [...own(staffDef, 'keysig'), ...own(staffDef, 'key.sig')]);
  if (typeof key === 'string') staffDef.setAttribute(parseFloat(version) >= 5 ? 'keysig' : 'key.sig', key);
  else staffDef.append(stateCopy(key));
}

function setMeter(staffDef, source) {
  drop(staffDef, ['meterSig', 'meterSigGrp'], own(staffDef, 'meter.'));
  if (source.localName.startsWith('meterSig')) {
    staffDef.append(stateCopy(source));
    return;
  }
  for (const a of own(source, 'meter.')) staffDef.setAttribute(a, source.getAttribute(a));
  const sig = child(source, ['meterSigGrp', 'meterSig']);
  if (sig) staffDef.append(stateCopy(sig));
}

function setClef(staffDef, source) {
  drop(staffDef, ['clef'], own(staffDef, 'clef.'));
  if (source.localName === 'clef') staffDef.append(stateCopy(source));
  else for (const a of own(source, 'clef.')) staffDef.setAttribute(a, source.getAttribute(a));
}

function copyTempo(source, score) {
  for (const a of ['midi.bpm', 'mm', 'mm.unit', 'mm.dots']) {
    if (source.getAttribute(a)) score.querySelector('scoreDef')?.setAttribute(a, source.getAttribute(a));
  }
}

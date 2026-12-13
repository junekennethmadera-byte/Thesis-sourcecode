// Offline screening of recognizable citations, not a guarantee of style compliance.
const YEAR = '(?:(?:18|19|20|21)\\d{2}[a-z]?|n\\.\\s*d\\.)';
const NAME = "[\\p{Lu}][\\p{L}\\p{M}'’\\-]+(?:[ \\t]+(?:(?:de|del|la|van|von|of|the)[ \\t]+)*[\\p{Lu}][\\p{L}\\p{M}'’\\-]+){0,5}";
const AUTHORS = `${NAME}(?:[ \\t]+et[ \\t]+al\\.|[ \\t]*(?:&|and)[ \\t]+${NAME})?`;
const clean = value => String(value || '').replace(/\s+/g, ' ').trim();
const key = value => clean(value).normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const yearKey = value => String(value).toLowerCase().replace(/\s/g, '');
const excerpt = value => clean(value).slice(0, 280);

function authorKeys(value) {
  let author = clean(value).replace(/^(?:see also|see|e\.g\.,?|cf\.|according to)\s+/i, '');
  const aliases = [...author.matchAll(/\[([^\]]+)\]/g)].map(match => key(match[1]));
  author = author.replace(/\[[^\]]+\]/g, '').replace(/\bet\s+al\.?/gi, '').trim();
  const parts = author.split(/\s*(?:&|\band\b)\s*/i);
  const primary = key(parts[0].replace(/,.*$/, ''));
  return { primary, secondary: parts.length > 1 ? key(parts.at(-1).replace(/,.*$/, '')) : '', aliases };
}

function splitSections(source) {
  // A heading must occupy its own line: prose and table-of-contents mentions do not qualify.
  const headings = [...source.matchAll(/^[ \t]*(?:(?:chapter\s+)?(?:[IVX]+|\d+)[. :\t]+)?(?:references|bibliography|works[ \t]+cited)[ \t]*:?[ \t]*\r?$/gim)];
  if (!headings.length) return { body: source, references: '', found: false };
  const heading = headings.at(-1);
  const tail = source.slice(heading.index + heading[0].length);
  const end = tail.search(/^[ \t]*(?:appendix|appendices|curriculum vitae)\b/im);
  return { body: source.slice(0, heading.index), references: end < 0 ? tail : tail.slice(0, end), found: true };
}

function parseReferences(text) {
  const lines = text.replace(/\r/g, '').split('\n');
  const entries = [];
  let pending = '';
  const start = new RegExp(`^(?:\\[\\d{1,3}\\]|\\d{1,3}\\.)\\s+|^${NAME},\\s|^.{2,160}\\(\\s*${YEAR}\\s*\\)`, 'u');
  for (const raw of lines) {
    const line = clean(raw);
    if (!line || /^\d{1,4}$/.test(line) || /^(?:references|bibliography|works cited)$/i.test(line)) continue;
    if (pending && start.test(line)) { entries.push(pending); pending = ''; }
    pending += (pending ? ' ' : '') + line;
  }
  if (pending) entries.push(pending);
  return entries.slice(0, 1000).map((raw, index) => {
    const number = raw.match(/^(?:\[(\d{1,3})\]|(\d{1,3})\.)\s+/);
    const text = number ? raw.slice(number[0].length) : raw;
    const year = new RegExp(`\\(\\s*(${YEAR})\\s*\\)|\\b((?:18|19|20|21)\\d{2}[a-z]?)\\b`, 'i').exec(text);
    const prefix = text.slice(0, year?.index ?? text.length);
    const author = text.includes(',') ? text.split(',')[0] : prefix.replace(/\.\s*$/, '');
    const familyNames = [...prefix.matchAll(/([\p{Lu}][\p{L}\p{M}'’\-]+(?:\s+[\p{Lu}][\p{L}'’\-]+)*),\s*[\p{Lu}]\./gu)].map(match => key(match[1]));
    const aliases = [...prefix.matchAll(/\[([^\]]+)\]/g)].map(match => key(match[1]));
    return { id: index + 1, number: number ? Number(number[1] || number[2]) : null,
      author: key(author.replace(/\[[^\]]+\]/g, '')), familyNames, aliases,
      year: year ? yearKey(year[1] || year[2]) : null,
      doi: text.match(/\b10\.\d{4,9}\/[^\s]+/i)?.[0]?.replace(/[.,;)]+$/, '').toLowerCase() || null,
      text: excerpt(raw), raw, parsed: Boolean(number || (year && author && author.length < 180)) };
  });
}

function parseCitations(body, references) {
  const citations = [];
  const spans = [];
  const add = (value, index, type, author, year, number) => {
    citations.push({ text: excerpt(value), position: index, type, ...authorKeys(author), year: year && yearKey(year), number });
  };
  const parenthetical = /\(([^()\n]{1,500})\)/g;
  for (const match of body.matchAll(parenthetical)) {
    let found = false;
    for (const part of match[1].split(';')) {
      const years = [...part.matchAll(new RegExp(YEAR, 'gi'))];
      if (!years.length) continue;
      const author = part.slice(0, years[0].index).replace(/[,\s]+$/, '').trim();
      if (!/\p{L}/u.test(author) || /\d/.test(author) || /^(?:p|pp|chapter|table|figure)\b/i.test(author)) continue;
      for (const year of years) add(`${author}, ${year[0]}`, match.index, 'author-year', author, year[0]);
      found = true;
    }
    if (found) spans.push([match.index, match.index + match[0].length]);
  }
  const narrative = new RegExp(`(${AUTHORS})[ \\t]*\\((${YEAR})(?:[ \\t]*,[^)]{0,60})?\\)`, 'gu');
  for (const match of body.matchAll(narrative)) {
    const author = match[1].replace(/^(?:According to|See|As described by)\s+/, '');
    add(match[0], match.index, 'author-year', author, match[2]);
    spans.push([match.index, match.index + match[0].length]);
  }
  for (const match of body.matchAll(/\[((?:\d{1,3})(?:\s*[,;\-–]\s*\d{1,3})*)\]/g)) {
    if (spans.some(([start,end]) => match.index >= start && match.index < end)) continue;
    for (const part of match[1].split(/[,;]/)) {
      const range = part.trim().split(/[-–]/).map(Number);
      const [first, last = first] = range;
      if (last < first || last - first > 100) { add(match[0], match.index, 'unsupported', '', null); continue; }
      for (let number = first; number <= last; number++) add(`[${number}]`, match.index, 'numbered', '', null, number);
    }
  }
  const mla = new RegExp(`\\((${AUTHORS})[ \\t]+(\\d{1,4}(?:[-–]\\d{1,4})?)\\)`, 'gu');
  for (const match of body.matchAll(mla)) {
    if (spans.some(([start,end]) => match.index >= start && match.index < end)) continue;
    // Four-digit parenthetical years belong to author-year style, not MLA locators.
    add(match[0], match.index, 'author-page', match[1], null);
  }
  // Narrative MLA: the author's surname precedes prose and a page-only citation.
  for (const match of body.matchAll(/\((\d{1,4}(?:[-–]\d{1,4})?)\)/g)) {
    if (spans.some(([start,end]) => match.index >= start && match.index < end)) continue;
    const context = key(body.slice(Math.max(0, match.index - 180), match.index));
    const named = references.filter(ref => ref.author && (` ${context} `).includes(` ${ref.author} `));
    if (named.length === 1) add(match[0], match.index, 'author-page', named[0].author, null);
  }
  return citations.slice(0, 5000);
}

function analyzeCitationConsistency(text, options = {}) {
  const original = String(text || '');
  const source = original.slice(0, 2000000).replace(/\u00a0/g, ' ');
  const sections = splitSections(source);
  const references = parseReferences(sections.references);
  const citations = parseCitations(sections.body, references);
  const findings = [];
  const matched = [];
  const used = new Set();
  const aliases = new Map();
  const add = (code, message, citation, reference) => findings.push({ code, message, citation: citation?.text, reference: reference?.text, referenceId: reference?.id });
  const scopePartial = options.complete === false || original.length > source.length || references.length >= 1000 || citations.length >= 5000;
  if (options.source === 'metadata_only' || !source.trim()) {
    return { provider: 'local-citation-consistency-v1', status: 'not_assessed', consistent: false, inTextCitations: 0, referenceEntries: 0,
      matchedCitations: 0, issues: ['Upload a readable manuscript PDF to check citations and references.'], findings: [], matches: [],
      coverage: { source: options.source || 'manuscript_text', complete: false, referenceSectionFound: false } };
  }
  if (!sections.found) add('missing_reference_section', 'No References, Bibliography, or Works Cited heading was found on its own line.');
  if (!citations.length) add('no_citations', 'No supported in-text citations were detected. Review the citation style and extracted text.');
  if (sections.found && !references.length) add('empty_references', 'The reference section contains no recognizable entries.');
  if (scopePartial) add('incomplete_text', 'Only part of the manuscript could be checked. Review the remaining pages and references.');
  for (const citation of citations) for (const alias of citation.aliases) aliases.set(alias, citation.primary);
  for (const ref of references) for (const alias of ref.aliases) aliases.set(alias, ref.author);
  for (const citation of citations) {
    const author = aliases.get(citation.primary) || citation.primary;
    const sameAuthor = references.filter(ref => ref.parsed && (ref.author === author || ref.aliases.includes(author))
      && (!citation.secondary || ref.familyNames.includes(citation.secondary) || key(ref.raw).includes(citation.secondary)));
    const matches = citation.type === 'numbered' ? references.filter(ref => ref.number === citation.number)
      : citation.type === 'unsupported' ? [] : sameAuthor.filter(ref => citation.type === 'author-page' || ref.year === citation.year);
    if (matches.length === 1) {
      used.add(matches[0].id);
      matched.push({ citation: citation.text, referenceId: matches[0].id, reference: matches[0].text });
    } else if (matches.length > 1) {
      matches.forEach(ref => used.add(ref.id));
      add('ambiguous_reference', `More than one reference may match ${citation.text}. Check author names, year suffixes, or the cited title.`, citation);
    } else if (sameAuthor.length && citation.type === 'author-year') {
      sameAuthor.forEach(ref => used.add(ref.id));
      add('year_mismatch', `The author was found, but ${citation.year} does not match the reference year (${[...new Set(sameAuthor.map(ref => ref.year))].join(', ')}).`, citation, sameAuthor[0]);
    } else add(citation.type === 'unsupported' ? 'unsupported_citation' : 'missing_reference', `No matching reference was found for ${citation.text}.`, citation);
  }
  const seen = new Map();
  for (const ref of references) {
    if (!ref.parsed) add('unparsed_reference', 'This reference could not be reliably parsed. Check its author, year, and entry boundaries.', null, ref);
    else if (!used.has(ref.id)) add('uncited_reference', 'No matching in-text citation was detected for this reference. Check whether it is cited or intentionally included in a bibliography.', null, ref);
    const identity = ref.doi || key(ref.raw);
    if (seen.has(identity)) add('duplicate_reference', `Possible duplicate of reference ${seen.get(identity)}.`, null, ref);
    else seen.set(identity, ref.id);
  }
  const issues = [...new Set(findings.map(item => item.message))];
  return { provider: 'local-citation-consistency-v1', status: scopePartial ? 'partial' : issues.length ? 'needs_review' : 'consistent',
    consistent: !issues.length && matched.length > 0, inTextCitations: citations.length, referenceEntries: references.length,
    matchedCitations: matched.length, issues, findings, matches: matched,
    coverage: { source: options.source || 'manuscript_text', complete: !scopePartial, referenceSectionFound: sections.found,
      supportedStyles: ['author-year (APA-style)', 'author-page (common MLA-style)', 'numbered brackets'],
      note: 'Pattern-based screening of extracted text. Unsupported styles, OCR errors, title-only citations, and ambiguous authors need manual review. This does not verify source existence or full APA/MLA formatting.' } };
}

module.exports = { analyzeCitationConsistency };

const test = require('node:test');
const assert = require('node:assert/strict');
const { analyzeCitationConsistency: check } = require('../search-engine/citations');
const codes = result => result.findings.map(item => item.code);

test('matches APA narrative, grouped citations, et al., two authors, suffixes and n.d.', () => {
  const result = check(`Santos (2020) describes the system. Prior findings (Cruz & Reyes, 2021; Li et al., 2022a; Li et al., 2022b; Garcia, n.d.) support it.
References
Santos, A. (2020). Digital archives. Journal of Archives.
Cruz, B., & Reyes, C. (2021). Repository workflows. Computing Journal.
Li, X., Wang, Y., & Yu, Z. (2022a). The first study. Academic Journal.
Li, X., Wang, Y., & Yu, Z. (2022b). The second study. Academic Journal.
Garcia, D. (n.d.). Undated research guide. School Press.`);
  assert.equal(result.inTextCitations, 5);
  assert.equal(result.referenceEntries, 5);
  assert.equal(result.matchedCitations, 5);
  assert.equal(result.consistent, true, JSON.stringify(result.findings));
});

test('reports missing, wrong-year, and uncited references separately', () => {
  const result = check(`The evidence (Santos, 2021; Cruz, 2020) needs review.
References
Santos, A. (2020). Related studies. Academic Press.
Reyes, B. (2019). Unused research. Academic Press.`);
  assert.ok(codes(result).includes('missing_reference'));
  assert.ok(codes(result).includes('year_mismatch'));
  assert.equal(result.findings.filter(item => item.code === 'uncited_reference').length, 1);
  assert.equal(result.consistent, false);
});

test('does not count reference-list dates or prose mentioning references as citations', () => {
  const result = check(`We discuss references in this chapter. No author citations appear.
References
Santos, A. (2020). Archives (Cruz, 2018). School Press.`);
  assert.equal(result.inTextCitations, 0);
  assert.equal(result.referenceEntries, 1);
  assert.equal(result.consistent, false);
  const prose = check('References are useful, as Santos (2020) explains.');
  assert.equal(prose.coverage.referenceSectionFound, false);
});

test('handles wrapped reference entries and ignores the appendix', () => {
  const result = check(`A result (Santos, 2020) was found.
REFERENCES
Santos, A. (2020). Research
on archived documents.
School Press. https://doi.org/10.1234/example
APPENDIX A
Instructions (Cruz, 2021).`);
  assert.equal(result.referenceEntries, 1);
  assert.equal(result.inTextCitations, 1);
  assert.equal(result.consistent, true, JSON.stringify(result.findings));
});

test('supports organizational abbreviations and accented compound surnames', () => {
  const result = check(`Research (World Health Organization [WHO], 2020) agrees with WHO (2020). Other work (De la Cruz, 2021; García, 2022) is relevant.
References
World Health Organization. (2020). Health guidance. WHO.
De la Cruz, A. (2021). Research methods. School Press.
García, B. (2022). Learning outcomes. School Press.`);
  assert.equal(result.matchedCitations, 4, JSON.stringify(result));
  assert.equal(result.consistent, true);
});

test('checks numbered ranges against explicit reference numbers', () => {
  const result = check(`Earlier work [1-3, 5] describes this.
References
[1] A. Santos, Research methods, 2020.
[2] B. Cruz, Digital libraries, 2021.
[3] C. Reyes, Online learning, 2022.`);
  assert.equal(result.inTextCitations, 4);
  assert.equal(result.matchedCitations, 3);
  assert.equal(result.findings.filter(item => item.code === 'missing_reference').length, 1);
});

test('matches common MLA author-page and narrative page citations', () => {
  const result = check(`Archives preserve research (Smith 23). Smith also discusses access (27).
Works Cited
Smith, John. Research Archives. School Press, 2020.`);
  assert.equal(result.matchedCitations, 2, JSON.stringify(result));
  assert.equal(result.consistent, true);
});

test('reports ambiguous same-author entries and duplicate DOIs', () => {
  const result = check(`The studies (Smith, 2020) support this.
References
Smith, J. (2020). First work. https://doi.org/10.1234/example
Smith, K. (2020). Second work. https://doi.org/10.1234/example`);
  assert.ok(codes(result).includes('ambiguous_reference'));
  assert.ok(codes(result).includes('duplicate_reference'));
  assert.equal(result.consistent, false);
});

test('metadata-only and partial extraction never claim complete consistency', () => {
  assert.equal(check('An abstract (Santos, 2020)', { source: 'metadata_only' }).status, 'not_assessed');
  const text = 'A result (Santos, 2020).\nReferences\nSantos, A. (2020). Research methods. School Press.';
  const result = check(text, { complete: false });
  assert.equal(result.status, 'partial');
  assert.equal(result.consistent, false);
});

test('missing and unsupported references cannot silently pass', () => {
  assert.equal(check('Prior studies (Santos, 2020).').consistent, false);
  const result = check('Previous studies support this.\nReferences\nAn incomplete entry without author or date');
  assert.ok(codes(result).includes('unparsed_reference'));
  assert.equal(result.consistent, false);
});

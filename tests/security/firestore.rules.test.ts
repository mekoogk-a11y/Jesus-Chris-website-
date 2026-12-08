import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rootRulesPath = path.resolve(process.cwd(), 'firestore.rules');
const mirrorRulesPath = path.resolve(process.cwd(), 'firebase/firestore.rules');

test('firestore.rules and firebase/firestore.rules are synchronized and non-empty', () => {
  const rootRules = fs.readFileSync(rootRulesPath, 'utf8');
  const mirrorRules = fs.readFileSync(mirrorRulesPath, 'utf8');
  assert.ok(rootRules.length > 500);
  assert.equal(rootRules, mirrorRules, 'Root and firebase/ firestore.rules must match identically.');
});

test('firestore.rules contains global default-deny catch-all and zero wildcard allow-true rules', () => {
  const rules = fs.readFileSync(rootRulesPath, 'utf8');
  assert.equal(/allow\s+read,\s*write\s*:\s*if\s+true/i.test(rules), false);
  assert.match(rules, /match\s+\/\{document=\*\*\}\s*\{\s*allow\s+read,\s*write:\s*if\s+false;\s*\}/);
});

test('firestore.rules enforces bootstrapped admin mekoogk@gmail.com and strict RBAC on all collections', () => {
  const rules = fs.readFileSync(rootRulesPath, 'utf8');
  assert.match(rules, /request\.auth\.token\.email\s*==\s*'mekoogk@gmail\.com'/);
  assert.match(rules, /request\.auth\.token\.email_verified\s*==\s*true/);
  assert.match(rules, /match\s+\/Users\/\{userId\}/);
  assert.match(rules, /match\s+\/Conversations\/\{conversationId\}/);
  assert.match(rules, /match\s+\/Messages\/\{messageId\}/);
  assert.match(rules, /match\s+\/Feedback\/\{feedbackId\}/);
  assert.match(rules, /match\s+\/Donations\/\{donationId\}/);
  assert.match(rules, /match\s+\/AppSettings\/\{settingId\}/);
  assert.match(rules, /match\s+\/KnowledgeBase\/\{itemId\}/);
  assert.match(rules, /allow\s+list:\s*if\s+isAdmin\(\)/);
  assert.match(rules, /'editor'/);
  assert.match(rules, /'researcher'/);
  assert.match(rules, /'reader'/);
});

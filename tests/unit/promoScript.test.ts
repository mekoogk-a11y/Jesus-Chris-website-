import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BANK_OF_KHARTOUM_ACCOUNT,
  PROMO_VIDEO_SCENES,
  buildPromoTimeline,
  computeActiveSceneAtTime,
  getDefaultPromoScript,
  validatePromoScriptText,
} from '../../src/lib/video/promoScript.ts';

test('PROMO_VIDEO_SCENES covers website identity, 12 modules, AI chat, and Bank of Khartoum 2813955', () => {
  assert.equal(PROMO_VIDEO_SCENES.length, 4);
  assert.ok(PROMO_VIDEO_SCENES[0].titleAr.includes('موقع المسيح عليه السلام'));
  assert.ok(PROMO_VIDEO_SCENES[1].titleAr.includes('اثنا عشر'));
  assert.ok(PROMO_VIDEO_SCENES[3].titleAr.includes(BANK_OF_KHARTOUM_ACCOUNT));
});

test('Sudanese promo script mentions site name, sections, and Bank of Khartoum account 2813955', () => {
  const script = getDefaultPromoScript('sudanese');
  assert.ok(script.includes('موقع المسيح عليه السلام'));
  assert.ok(script.includes('بنك الخرطوم'));
  assert.ok(script.includes(BANK_OF_KHARTOUM_ACCOUNT));
});

test('validatePromoScriptText enforces length constraints and trims whitespace', () => {
  assert.equal(validatePromoScriptText('short').valid, false);
  const ok = validatePromoScriptText('  موقع   المسيح   عليه السلام   2813955  ');
  assert.equal(ok.valid, true);
  assert.equal(ok.cleaned, 'موقع المسيح عليه السلام 2813955');
});

test('buildPromoTimeline partitions total duration across all scenes cleanly', () => {
  const timeline = buildPromoTimeline(24);
  assert.equal(timeline.length, 4);
  assert.equal(timeline[0].startSec, 0);
  assert.ok(Math.abs(timeline[timeline.length - 1].endSec - 24) < 0.001);

  const mid = computeActiveSceneAtTime(12, timeline);
  assert.ok(mid.index >= 1 && mid.index <= 2);
  assert.ok(mid.localProgress >= 0 && mid.localProgress <= 1);
});

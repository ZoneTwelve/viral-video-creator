import assert from 'node:assert/strict';
import test from 'node:test';
import { readCharacter, problems, lock, shotPrompt } from './character.mjs';

const luka = () => readCharacter('ja-tech-streamer-luka');

test('the committed character is locked', () => {
  assert.deepEqual(problems(luka()), []);
});

test('a character is not ready without its source, its consent or its sign-off', () => {
  const noSource = luka(); delete noSource.source;
  assert.match(problems(noSource).join('\n'), /source\.mode/);
  const portrait = luka(); portrait.source = { mode: 'portrait' };
  assert.match(problems(portrait).join('\n'), /source\.consent/);
  const reference = luka(); reference.source = { mode: 'reference', note: 'a clip' };
  assert.match(problems(reference).join('\n'), /source\.differs/);
  const unsigned = luka(); delete unsigned.approved;
  assert.match(problems(unsigned).join('\n'), /approved/);
  assert.deepEqual(problems(unsigned, { approval: false }), [], 'the test take may be made before sign-off');
  const noSheet = luka(); noSheet.sheet = [...noSheet.sheet, { id: 'extra', file: 'sheet/missing.png', aspect: '1:1', uses: [] }];
  assert.match(problems(noSheet).join('\n'), /"extra" has not been made/);
});

test('every take prompt carries the lock, the tone and the voice, and no word that pushes overacting', () => {
  const c = luka(), prompt = shotPrompt(c, { id: 'a', seconds: 8, say: 'テスト', aspect: '4:3 landscape' }, 'Seedance 2.0, medium quality');
  for (const part of [lock(c), c.performance, c.voice.instruct, c.camera]) assert.ok(prompt.includes(part));
  for (const field of [c.performance, c.voice.instruct]) assert.doesNotMatch(field.replace(/(never|not|no) [a-z -]+/gi, ''), /\b(rant|shout|indignant|furious|snaps|exaggerated|energetic|hyped)/i);
});

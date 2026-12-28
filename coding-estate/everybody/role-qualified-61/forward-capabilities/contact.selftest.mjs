import assert from 'node:assert/strict';
import { resolveSpeechChoices, gateConfirmedSpeech, executeRelatedVisualang } from './contact.mjs';

const speech = `speechcode Door {
  phrase "Door please" intent open
  phrase "Door please" intent inspect
  permission open allow
  permission inspect allow
  route open door.open
  route inspect door.inspect
}`;
const gate = `speakgate Door {
  identity Player
  ambiguity explicit
  permit open
  deny inspect
}`;
const choices = resolveSpeechChoices(speech,'  DOOR  please ');
assert.equal(choices.ambiguity,'ambiguous');
assert.deepEqual(choices.choices,['open','inspect']);
const approved = gateConfirmedSpeech(speech,gate,'door please','open','Player');
assert.equal(approved.runtime.route,'door.open');
assert.equal(gateConfirmedSpeech(speech,gate,'door please','inspect','Player').runtime.permitted,false);
assert.throws(() => gateConfirmedSpeech(speech,gate,'unmatched','open','Player'), {code:'SG_CONFIRMATION_MISMATCH'});
const visual = `visualang Door {
  organ Panel form PanelForm
  organ Handle form HandleForm
  organ Other form OtherForm
  relation Panel -> Handle
  relation Handle -> Panel
  behaviour Handle on touch route door.open
}`;
assert.equal(executeRelatedVisualang(visual,'Panel','touch').runtime.route, approved.runtime.route);
const ambiguous=visual.replace('relation Handle -> Panel','relation Handle -> Panel\n  relation Panel -> Other\n  behaviour Other on touch route door.inspect');
assert.throws(() => executeRelatedVisualang(ambiguous,'Panel','touch'),{code:'VISUALANG_CONTACT_AMBIGUOUS'});
console.log('Speech-Code, SpeakGate and Visualang passed the existing intent gate and related-organ handoff.');

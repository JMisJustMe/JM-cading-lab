import { SpeechCode, SpeakGate } from '../native/speech-meaning-four.mjs';
import { Visualang } from '../native/final-five-coding-faces.mjs';
import { need } from '../../../sovereign-ten/direct/native-core.mjs';

export function resolveSpeechChoices(source, utterance) {
  const program = SpeechCode.parse(source);
  const phrase = String(utterance ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  const matches = program.phrases.filter(item => item.phrase === phrase);
  const choices = [...new Set(matches.map(item => item.intent))];
  return { program, choices, ambiguity: choices.length > 1 ? 'ambiguous' : choices.length ? 'exact' : 'unmatched' };
}

export function gateConfirmedSpeech(speechSource, gateSource, utterance, confirmedIntent, identity) {
  const resolution = resolveSpeechChoices(speechSource, utterance);
  need(resolution.choices.includes(confirmedIntent), 'SG_CONFIRMATION_MISMATCH', 'Confirmation must name an intent for this utterance.');
  const permission = resolution.program.permissions[confirmedIntent];
  return SpeakGate.execute(gateSource, {
    intent: confirmedIntent,
    ambiguity: 'explicit',
    permission,
    route: permission === 'allow' ? resolution.program.routes[confirmedIntent] : null
  }, identity);
}

export function executeRelatedVisualang(source, entry, contact) {
  const ast = Visualang.parse(source);
  need(Object.hasOwn(ast.organs, entry), 'VISUALANG_ORGAN', 'Starting organ is missing.');
  const visited = new Set([entry]);
  let frontier = [entry];
  while (frontier.length) {
    const matching = frontier.filter(organ => ast.behaviours.some(item => item.organ === organ && item.contact === contact));
    need(matching.length <= 1, 'VISUALANG_CONTACT_AMBIGUOUS', 'Several equally near organs handle this contact.');
    if (matching.length) return Visualang.execute(source, matching[0], contact);
    const next = [];
    for (const relation of ast.relations) {
      if (!frontier.includes(relation.from) || visited.has(relation.to)) continue;
      visited.add(relation.to);
      next.push(relation.to);
    }
    frontier = next;
  }
  need(false, 'VISUALANG_BEHAVIOUR', 'No related organ handles this contact.');
}

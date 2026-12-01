export function selectRegistrationVoice(voices: SpeechSynthesisVoice[]) {
  const localEnglish = voices.filter((voice) => voice.localService && /^en(?:-|_)/i.test(voice.lang));
  return localEnglish.find((voice) => voice.lang === "en-ZA") ?? localEnglish.find((voice) => voice.default) ?? localEnglish[0];
}
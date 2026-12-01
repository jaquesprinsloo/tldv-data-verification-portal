import { describe, expect, it } from "bun:test";
import { selectRegistrationVoice } from "./registrationSpeech";

describe("private registration speech", () => {
  it("never selects a remote speech voice, even when it is the default", () => {
    const remote = { localService: false, lang: "en-ZA", default: true };
    const local = { localService: true, lang: "en-GB", default: false };
    expect(selectRegistrationVoice([remote, local])).toBe(local);
    expect(selectRegistrationVoice([remote])).toBeUndefined();
  });
  it("prefers on-device South African English and handles missing English voices", () => {
    const british = { localService: true, lang: "en-GB", default: true };
    const southAfrican = { localService: true, lang: "en-ZA", default: false };
    expect(selectRegistrationVoice([british, southAfrican])).toBe(southAfrican);
    expect(selectRegistrationVoice([{ localService: true, lang: "fr-FR" }])).toBeUndefined();
    expect(selectRegistrationVoice([])).toBeUndefined();
  });
});
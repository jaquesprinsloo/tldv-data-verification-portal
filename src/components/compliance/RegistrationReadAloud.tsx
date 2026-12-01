import { useEffect, useRef, useState } from "react";
import { Pause, Play, Square, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { selectRegistrationVoice } from "@/lib/registrationSpeech";

type Passage = { title: string; text: string };

export default function RegistrationReadAloud({ passages }: { passages: Passage[] }) {
  const [supported, setSupported] = useState(false);
  const [state, setState] = useState<"idle" | "playing" | "paused">("idle");
  const [section, setSection] = useState(0);
  const [error, setError] = useState("");
  const run = useRef(0);
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    setSupported("speechSynthesis" in window && "SpeechSynthesisUtterance" in window);
    if ("speechSynthesis" in window) window.speechSynthesis.getVoices();
    return () => {
      run.current += 1;
      if (utterance.current && "speechSynthesis" in window) window.speechSynthesis.cancel();
      utterance.current = null;
    };
  }, []);

  const stop = () => {
    run.current += 1;
    window.speechSynthesis.cancel();
    utterance.current = null;
    setState("idle");
    setSection(0);
  };

  const play = () => {
    const synth = window.speechSynthesis;
    if (state === "paused") {
      synth.resume();
      setState("playing");
      return;
    }
    // Only device-local voices: never send form or undertaking text to a remote speech service.
    const voice = selectRegistrationVoice(synth.getVoices());
    if (!voice) {
      setError("No on-device English voice is available. Enable an English speech voice in your device settings, then try again.");
      return;
    }
    setError("");
    synth.cancel();
    const id = ++run.current;
    const chunks = passages.flatMap((passage, index) =>
      [passage.title, ...passage.text.split(/(?<=[.!?])\s+/)]
        .filter((text) => text.trim())
        .map((text) => ({ text, index })),
    );
    const speak = (index: number) => {
      if (id !== run.current) return;
      const chunk = chunks[index];
      if (!chunk) {
        utterance.current = null;
        setState("idle");
        setSection(0);
        return;
      }
      const next = new SpeechSynthesisUtterance(chunk.text);
      next.voice = voice;
      next.lang = voice.lang;
      next.rate = 0.95;
      next.onend = () => speak(index + 1);
      next.onerror = () => {
        if (id !== run.current) return;
        run.current += 1;
        utterance.current = null;
        setState("idle");
        setError("Reading stopped. Please try again; you can still read and complete the form below.");
      };
      utterance.current = next;
      setSection(chunk.index);
      setState("playing");
      synth.speak(next);
    };
    speak(0);
  };

  return (
    <div className="border-y border-border py-4 space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" className="min-h-11" disabled={!supported} onClick={state === "playing" ? () => {
          window.speechSynthesis.pause();
          setState("paused");
        } : play}>
          {state === "playing" ? <Pause className="mr-2 h-4 w-4" /> : state === "paused" ? <Play className="mr-2 h-4 w-4" /> : <Volume2 className="mr-2 h-4 w-4" />}
          {state === "playing" ? "Pause reading" : state === "paused" ? "Resume reading" : "Listen to registration form"}
        </Button>
        {state !== "idle" && (
          <Button type="button" variant="ghost" className="min-h-11" onClick={stop}>
            <Square className="mr-2 h-4 w-4" /> Stop reading
          </Button>
        )}
      </div>
      <p role="status" className="text-sm text-muted-foreground break-words">
        {!supported ? "Read-aloud is not supported in this browser." : state !== "idle" ? `${state === "paused" ? "Paused" : "Reading"}: ${passages[section]?.title}` : "On-device English voice · Your entered personal details are not read aloud."}
      </p>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
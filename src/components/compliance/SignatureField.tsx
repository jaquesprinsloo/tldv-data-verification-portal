import { useEffect, useRef } from "react";
import SignaturePad from "signature_pad";
import { Button } from "@/components/ui/button";
import { Eraser } from "lucide-react";
export default function SignatureField({
  onChange,
  disabled,
}: {
  onChange: (data: string) => void;
  disabled?: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pad = useRef<SignaturePad>();
  const callback = useRef(onChange);
  callback.current = onChange;
  useEffect(() => {
    if (!canvas.current) return;
    const element = canvas.current;
    const signature = new SignaturePad(element, {
      penColor: getComputedStyle(element).color,
      minWidth: 1,
      maxWidth: 2.5,
    });
    pad.current = signature;
    const resize = () => {
      const data = signature.toData();
      const ratio = Math.max(window.devicePixelRatio || 1, 1);
      element.width = element.clientWidth * ratio;
      element.height = element.clientHeight * ratio;
      element.getContext("2d")?.scale(ratio, ratio);
      signature.clear();
      signature.fromData(data);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    resize();
    const end = () =>
      callback.current(
        signature.isEmpty() ? "" : signature.toDataURL("image/png"),
      );
    signature.addEventListener("endStroke", end);
    return () => {
      observer.disconnect();
      signature.removeEventListener("endStroke", end);
      signature.off();
    };
  }, []);
  useEffect(() => {
    if (disabled) pad.current?.off();
    else pad.current?.on();
  }, [disabled]);
  return (
    <div className="space-y-2">
      <canvas
        ref={canvas}
        width={720}
        height={210}
        aria-label="Draw your signature"
        className="w-full h-[160px] touch-none rounded-md border border-input bg-background text-foreground"
      />
      <Button
        type="button"
        variant="outline"
        disabled={disabled}
        className="min-h-11"
        onClick={() => {
          pad.current?.clear();
          onChange("");
        }}
      >
        <Eraser className="mr-2 h-4 w-4" />
        Clear signature
      </Button>
    </div>
  );
}

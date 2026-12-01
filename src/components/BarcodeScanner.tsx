"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { Camera, Keyboard } from "lucide-react";
import { Alert, Button, Field, Input, Modal, SegmentedControl } from "@/components/ui";

interface Props {
  open: boolean;
  onClose: () => void;
  /** Called for every code read. The scanner stays open for the next one. */
  onScan: (code: string) => void;
  /** Result of the last scan ("Added Peak Milk 400g"), announced to screen readers. */
  feedback?: { text: string; ok: boolean } | null;
}

const REGION_ID = "barcode-scanner-region";
const REPEAT_WINDOW_MS = 2500; // the camera reads the same code many times a second

/**
 * Scan with the camera (starts by itself) or type/scan a code with a device.
 * Stays open so a whole basket can be scanned without reopening it.
 */
export default function BarcodeScanner({ open, onClose, onScan, feedback }: Props) {
  return (
    <Modal open={open} onOpenChange={(o) => !o && onClose()} title="Scan items" description="Point the camera at a barcode, or type it in.">
      {open && <ScannerBody onScan={onScan} feedback={feedback} />}
    </Modal>
  );
}

function ScannerBody({ onScan, feedback }: Pick<Props, "onScan" | "feedback">) {
  const [mode, setMode] = useState<"camera" | "manual">("camera");
  const [error, setError] = useState("");
  const [code, setCode] = useState("");
  const scanner = useRef<Html5Qrcode | null>(null);
  const last = useRef({ code: "", at: 0 });
  const onScanRef = useRef(onScan);
  useEffect(() => {
    onScanRef.current = onScan;
  });

  const stop = useCallback(async () => {
    const s = scanner.current;
    scanner.current = null;
    if (!s) return;
    try {
      if (s.isScanning) await s.stop();
      s.clear();
    } catch {
      /* already stopped */
    }
  }, []);

  // Camera mode: start as soon as the region is on screen, stop when leaving
  useEffect(() => {
    if (mode !== "camera") return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const s = new Html5Qrcode(REGION_ID);
        scanner.current = s;
        await s.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 260, height: 160 } },
          (decoded) => {
            const now = Date.now();
            if (decoded === last.current.code && now - last.current.at < REPEAT_WINDOW_MS) return;
            last.current = { code: decoded, at: now };
            onScanRef.current(decoded);
          },
          () => {
            /* no code in this frame */
          },
        );
        if (cancelled) await stop();
      } catch {
        if (!cancelled) {
          setError("The camera did not start. Allow camera access, or type the barcode instead.");
          setMode("manual");
        }
      }
    }, 50);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      void stop();
    };
  }, [mode, stop]);

  const submitManual = (e: React.FormEvent) => {
    e.preventDefault();
    const value = code.trim();
    if (!value) return;
    onScan(value);
    setCode("");
  };

  return (
    <div className="space-y-4">
      <SegmentedControl
        label="How to scan"
        value={mode}
        onChange={(m) => {
          setError("");
          setMode(m);
        }}
        options={[
          { value: "camera", label: "Camera", icon: <Camera /> },
          { value: "manual", label: "Type or scan", icon: <Keyboard /> },
        ]}
      />

      {error && <Alert tone="warning">{error}</Alert>}

      {mode === "camera" ? (
        <div id={REGION_ID} className="aspect-[4/3] w-full overflow-hidden rounded-lg bg-foreground/90" />
      ) : (
        <form onSubmit={submitManual} className="space-y-3">
          <Field label="Barcode or SKU" hint="A scanner plugged into this device types the code here for you.">
            <Input value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" autoCapitalize="none" data-autofocus />
          </Field>
          <Button type="submit" block disabled={!code.trim()}>
            Add to cart
          </Button>
        </form>
      )}

      <p role="status" aria-live="polite" className="min-h-6 text-center font-semibold">
        {feedback && (
          <span className={feedback.ok ? "text-success-soft-foreground" : "text-danger-soft-foreground"}>{feedback.text}</span>
        )}
      </p>
    </div>
  );
}

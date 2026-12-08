/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useRef, useState } from "react";
import useTimer from "@/hooks/use-timer";
import { signupErrorMessage } from "@/services/auth.service";

const CODE_POSITIONS = [1, 2, 3, 4, 5, 6];

export function VerifyEmail({
  email,
  onVerify,
  onResend,
  onChangeEmail,
}: {
  email: string;
  onVerify: (code: string) => Promise<void>;
  onResend: () => Promise<{ resend_after: number }>;
  onChangeEmail: () => void;
}) {
  const [digits, setDigits] = useState(["", "", "", "", "", ""]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const pending = useRef(false);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const { timer, setTimer } = useTimer(60);
  const code = digits.join("");

  const writeDigits = (index: number, value: string) => {
    const clean = value.replace(/\D/g, "").slice(0, 6 - index);
    setDigits((previous) => {
      const next = [...previous];
      if (!clean) next[index] = "";
      Array.from(clean).forEach((digit, offset) => {
        next[index + offset] = digit;
      });
      return next;
    });
    setError("");
    if (clean) inputs.current[Math.min(index + clean.length, 5)]?.focus();
  };

  const request = async (verify: boolean) => {
    if (pending.current || (verify ? code.length !== 6 : timer > 0)) return;
    pending.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (verify) await onVerify(code);
      else {
        const result = await onResend();
        setTimer(result.resend_after);
        setDigits(["", "", "", "", "", ""]);
        setNotice("A new code has been sent.");
        inputs.current[0]?.focus();
      }
    } catch (cause) {
      console.error(verify ? "Email verification failed" : "Resending verification code failed");
      setError(signupErrorMessage(cause));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  const changeEmail = (
    <button type="button" disabled={busy} onClick={onChangeEmail} className="text-12 text-accent-primary underline">
      Change Email
    </button>
  );

  return (
    <>
      <div className="space-y-2">
        <h1 className="text-20 font-semibold text-primary">Verify Your Email</h1>
        <p className="text-13 text-tertiary">We sent a 6-digit code to your email. {changeEmail}</p>
        <p className="text-12 break-all text-tertiary">{email}</p>
      </div>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          void request(true);
        }}
      >
        <div className="flex justify-between gap-2" role="group" aria-label="Verification code">
          {CODE_POSITIONS.map((position) => {
            const index = position - 1;
            const digit = digits[index];
            return (
              <input
                key={position}
                ref={(element) => {
                  inputs.current[index] = element;
                }}
                aria-label={`Code digit ${index + 1}`}
                inputMode="numeric"
                autoComplete={index === 0 ? "one-time-code" : "off"}
                maxLength={index === 0 ? 6 : 1}
                value={digit}
                disabled={busy}
                className="h-11 w-10 min-w-0 rounded-md border border-subtle bg-surface-1 text-center text-20 text-primary focus:border-accent-strong focus:outline-none"
                onChange={(event) => writeDigits(index, event.target.value)}
                onPaste={(event) => {
                  event.preventDefault();
                  writeDigits(index, event.clipboardData.getData("text"));
                }}
                onKeyDown={(event) => {
                  if (event.key === "Backspace" && !digit && index > 0) {
                    event.preventDefault();
                    writeDigits(index - 1, "");
                    inputs.current[index - 1]?.focus();
                  }
                  if (event.key === "ArrowLeft") inputs.current[Math.max(0, index - 1)]?.focus();
                  if (event.key === "ArrowRight") inputs.current[Math.min(5, index + 1)]?.focus();
                }}
              />
            );
          })}
        </div>
        <p className="text-13 text-tertiary">Check your spam folder if the email is missing.</p>
        {error && (
          <p role="alert" className="text-13 text-danger-primary">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="text-13 text-success-primary">
            {notice}
          </p>
        )}
        <button
          type="submit"
          disabled={busy || code.length !== 6}
          className="h-10 w-full rounded-full bg-[#135DDD] text-14 text-white hover:bg-[#104FC0] disabled:opacity-50"
        >
          Verify Email
        </button>
      </form>
      <div className="flex flex-col items-center gap-6">
        <button
          type="button"
          disabled={busy || timer > 0}
          onClick={() => void request(false)}
          className="text-12 text-accent-primary underline disabled:opacity-50"
        >
          Resend Code{timer > 0 ? ` (${timer}s)` : ""}
        </button>
        {changeEmail}
      </div>
    </>
  );
}

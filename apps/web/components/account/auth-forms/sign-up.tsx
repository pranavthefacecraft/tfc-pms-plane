/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useRef, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { E_PASSWORD_STRENGTH } from "@plane/constants";
import type { TOAuthOption } from "@plane/types";
import { getPasswordStrength, validatePersonName } from "@plane/utils";
import { PasswordStrengthIndicator } from "@plane/blocks/auth";
import { AuthService, signupErrorMessage } from "@/services/auth.service";
import { LegalPolicyLinks } from "../terms-and-conditions";
import { VerifyEmail } from "./verify-email";

const authService = new AuthService();

export function SignUpForm({
  defaultEmail,
  nextPath,
  oAuthOptions,
}: {
  defaultEmail: string;
  nextPath?: string;
  oAuthOptions: TOAuthOption[];
}) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState(defaultEmail);
  const [password, setPassword] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [verifying, setVerifying] = useState(false);
  const pending = useRef(false);
  const nameValidation = validatePersonName(fullName.trim());
  const inputClass =
    "h-10 w-full rounded-md border border-subtle bg-surface-1 px-3 text-14 text-primary placeholder:text-placeholder focus:border-accent-strong focus:outline-none";

  if (verifying) {
    return (
      <VerifyEmail
        email={email}
        onChangeEmail={() => {
          setVerifying(false);
          setError("");
        }}
        onResend={() => authService.sendSignupCode(email)}
        onVerify={async (code) => {
          const response = await authService.verifySignup({
            email,
            full_name: fullName,
            password,
            code,
            accepted_terms: acceptedTerms,
            next_path: nextPath,
          });
          window.location.assign(response.redirect_url);
        }}
      />
    );
  }

  return (
    <>
      <div className="space-y-2">
        <h1 className="text-20 font-semibold text-primary">Create Your Account</h1>
        <p className="text-14 text-tertiary">Start helping your customers with Clevdex.</p>
      </div>
      <form
        className="space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          if (pending.current || !acceptedTerms || nameValidation !== true) return;
          if (getPasswordStrength(password) !== E_PASSWORD_STRENGTH.STRENGTH_VALID) {
            setError("Please choose a stronger password.");
            return;
          }
          pending.current = true;
          setBusy(true);
          setError("");
          try {
            await authService.sendSignupCode(email);
            setVerifying(true);
          } catch (cause) {
            console.error("Could not send signup verification code");
            setError(signupErrorMessage(cause));
          } finally {
            pending.current = false;
            setBusy(false);
          }
        }}
      >
        <label className="block space-y-1.5 text-13 text-primary">
          <span>Full Name</span>
          <input
            name="full_name"
            autoComplete="name"
            required
            maxLength={50}
            placeholder="Your name"
            className={inputClass}
            value={fullName}
            readOnly={busy}
            onChange={(event) => setFullName(event.target.value)}
          />
        </label>
        {fullName && nameValidation !== true && (
          <p role="alert" className="text-12 text-danger-primary">
            {nameValidation}
          </p>
        )}
        <label className="block space-y-1.5 text-13 text-primary">
          <span>Email</span>
          <input
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="you@company.com"
            className={inputClass}
            value={email}
            readOnly={busy}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <div className="space-y-1.5">
          <label htmlFor="signup-password" className="text-13 text-primary">
            Password
          </label>
          <div className="relative">
            <input
              id="signup-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              className={`${inputClass} pr-10`}
              value={password}
              readOnly={busy}
              onChange={(event) => setPassword(event.target.value)}
            />
            <button
              type="button"
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute inset-y-0 right-3 text-tertiary"
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
          {password && getPasswordStrength(password) !== E_PASSWORD_STRENGTH.STRENGTH_VALID && (
            <PasswordStrengthIndicator password={password} isFocused />
          )}
        </div>
        <label className="flex items-start gap-2 text-12 text-secondary">
          <input
            type="checkbox"
            name="accepted_terms"
            value="true"
            required
            checked={acceptedTerms}
            aria-disabled={busy}
            onChange={(event) => !busy && setAcceptedTerms(event.target.checked)}
            className="mt-0.5 size-4 shrink-0 accent-[#135DDD]"
          />
          <span>
            I agree to the <LegalPolicyLinks termsLabel="Terms & Condition" />.
          </span>
        </label>
        {error && (
          <p role="alert" className="text-13 text-danger-primary">
            {error}
          </p>
        )}
        <button
          type="submit"
          className="h-10 w-full rounded-full bg-[#135DDD] text-14 text-white hover:bg-[#104FC0] disabled:opacity-50"
          disabled={busy || nameValidation !== true || !email || !password || !acceptedTerms}
        >
          {busy ? "Creating account..." : "Create account"}
        </button>
      </form>
      <div className="flex items-center gap-3 text-13 text-tertiary">
        <hr className="flex-1 border-subtle" />
        Or
        <hr className="flex-1 border-subtle" />
      </div>
      <div className="flex justify-center gap-4">
        {oAuthOptions
          .filter((option) => option.enabled !== false)
          .map((option) => (
            <button
              key={option.id}
              type="button"
              aria-label={option.text}
              title={option.text}
              disabled={busy}
              onClick={option.onClick}
              className="flex size-8 items-center justify-center"
            >
              {option.icon}
            </button>
          ))}
        <button
          type="button"
          disabled
          aria-label="Microsoft sign-up is not available"
          title="Microsoft sign-up is not available"
          className="grid size-6 grid-cols-2 gap-0.5"
        >
          <span className="bg-[#F25022]" />
          <span className="bg-[#7FBA00]" />
          <span className="bg-[#00A4EF]" />
          <span className="bg-[#FFB900]" />
        </button>
      </div>
      <p className="text-center text-13 text-primary">
        Already have an account?{" "}
        <Link href="/sign-in" className="hover:underline">
          Sign In
        </Link>
      </p>
    </>
  );
}

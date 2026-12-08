/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { ReactNode } from "react";
import { useRef, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { API_BASE_URL } from "@plane/constants";
import type { TOAuthOption } from "@plane/types";
import { checkEmailValidity } from "@plane/utils";
import { EAuthModes, EAuthenticationErrorCodes, authErrorHandler } from "@/helpers/authentication.helper";
import { AuthService } from "@/services/auth.service";
import { AuthOptions, AuthProviderOptions } from "./auth-options";
import { ForgotPasswordLink } from "./forgot-password-popover";
import { AuthUniqueCodeForm } from "./unique-code";

const authService = new AuthService();

export function SignInForm({
  defaultEmail,
  nextPath,
  oAuthOptions,
  allowSignup,
  isSMTPConfigured,
  allowMagicCode,
}: {
  defaultEmail: string;
  nextPath?: string;
  oAuthOptions: TOAuthOption[];
  allowSignup: boolean;
  isSMTPConfigured: boolean;
  allowMagicCode: boolean;
}) {
  const [email, setEmail] = useState(defaultEmail);
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [usingCode, setUsingCode] = useState(false);
  const [error, setError] = useState<ReactNode>(null);
  const pending = useRef(false);
  const csrfInput = useRef<HTMLInputElement>(null);
  const options = {
    acceptedTerms: false,
    rememberMe,
    onAcceptedTermsChange: () => undefined,
    onRememberMeChange: (value: boolean) => !busy && setRememberMe(value),
  };
  const inputClass =
    "h-10 w-full rounded-md border border-subtle bg-surface-1 px-3 text-14 text-primary placeholder:text-placeholder focus:border-accent-strong focus:outline-none";

  const reportError = (cause: unknown) => {
    console.error("Could not complete sign-in");
    const code = cause && typeof cause === "object" && "error_code" in cause ? String(cause.error_code) : "";
    const knownCode = Object.values(EAuthenticationErrorCodes).find((value) => value === code);
    setError((knownCode && authErrorHandler(knownCode, email)?.message) || "Could not sign in. Please try again.");
  };

  const generateCode = async () => {
    await authService.generateUniqueCode({ email });
    return { code: "" };
  };

  const handleCodeSignIn = async () => {
    if (pending.current || !checkEmailValidity(email)) return;
    pending.current = true;
    setBusy(true);
    setError(null);
    try {
      await generateCode();
      setUsingCode(true);
    } catch (cause) {
      reportError(cause);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  return (
    <>
      <div className="space-y-2">
        <h1 className="text-20 font-semibold text-primary">Welcome Back</h1>
        <p className="text-14 text-tertiary">Sign in to your Clevdex account.</p>
      </div>
      {error && (
        <p role="alert" className="text-13 text-danger-primary">
          {error}
        </p>
      )}
      {usingCode ? (
        <AuthUniqueCodeForm
          mode={EAuthModes.SIGN_IN}
          email={email}
          isExistingEmail
          handleEmailClear={() => {
            setUsingCode(false);
            setError(null);
          }}
          generateEmailUniqueCode={async () => {
            try {
              return await generateCode();
            } catch (cause) {
              reportError(cause);
              throw cause;
            }
          }}
          nextPath={nextPath}
          options={options}
        />
      ) : (
        <form
          className="space-y-4"
          method="POST"
          action={`${API_BASE_URL}/auth/sign-in/`}
          onSubmit={async (event) => {
            event.preventDefault();
            if (pending.current || !checkEmailValidity(email) || !password) return;
            const form = event.currentTarget;
            pending.current = true;
            setBusy(true);
            setError(null);
            let navigating = false;
            try {
              const account = await authService.emailCheck({ email });
              if (account.existing && account.status === "MAGIC_CODE") {
                await generateCode();
                setUsingCode(true);
                return;
              }
              const { csrf_token } = await authService.requestCSRFToken();
              if (!csrf_token || !csrfInput.current) throw new Error("CSRF token was not returned.");
              csrfInput.current.value = csrf_token;
              form.submit();
              navigating = true;
            } catch (cause) {
              reportError(cause);
            } finally {
              pending.current = navigating;
              setBusy(navigating);
            }
          }}
        >
          <input ref={csrfInput} type="hidden" name="csrfmiddlewaretoken" />
          {nextPath && <input type="hidden" name="next_path" value={nextPath} />}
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
            <label htmlFor="signin-password" className="text-13 text-primary">
              Password
            </label>
            <div className="relative">
              <input
                id="signin-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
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
          </div>
          <div className="flex items-start justify-between gap-2">
            <AuthOptions mode={EAuthModes.SIGN_IN} options={options} />
            <ForgotPasswordLink email={email} isSMTPConfigured={isSMTPConfigured} />
          </div>
          <button
            type="submit"
            disabled={busy || !checkEmailValidity(email) || !password}
            className="h-10 w-full rounded-full bg-[#135DDD] text-14 text-white hover:bg-[#104FC0] disabled:opacity-50"
          >
            {busy ? "Signing in..." : "Sign In"}
          </button>
        </form>
      )}
      <div className="flex items-center gap-3 text-13 text-tertiary">
        <hr className="flex-1 border-subtle" />
        Or
        <hr className="flex-1 border-subtle" />
      </div>
      <AuthProviderOptions mode={EAuthModes.SIGN_IN} options={oAuthOptions} disabled={busy} />
      {allowSignup && (
        <p className="text-center text-13 text-primary">
          New to Clevdex?{" "}
          <Link href="/sign-up" className="hover:underline">
            Create Account
          </Link>
        </p>
      )}
      {!usingCode && allowMagicCode && isSMTPConfigured && (
        <button
          type="button"
          disabled={busy || !checkEmailValidity(email)}
          onClick={() => void handleCodeSignIn()}
          className="text-center text-12 text-accent-primary hover:underline disabled:opacity-50"
        >
          Sign in with a code
        </button>
      )}
    </>
  );
}

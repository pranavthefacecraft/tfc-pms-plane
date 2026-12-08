import { EAuthModes } from "@plane/constants";
import type { TOAuthOption } from "@plane/types";
import { LegalPolicyLinks } from "../terms-and-conditions";

export type TAuthOptions = {
  acceptedTerms: boolean;
  rememberMe: boolean;
  onAcceptedTermsChange: (value: boolean) => void;
  onRememberMeChange: (value: boolean) => void;
};

export function AuthOptions({ mode, options }: { mode: EAuthModes; options: TAuthOptions }) {
  const signup = mode === EAuthModes.SIGN_UP;
  return (
    <label className="flex items-start gap-2 text-12 text-secondary">
      <input
        type="checkbox"
        name={signup ? "accepted_terms" : "remember_me"}
        value="true"
        checked={signup ? options.acceptedTerms : options.rememberMe}
        required={signup}
        onChange={(event) =>
          signup
            ? options.onAcceptedTermsChange(event.target.checked)
            : options.onRememberMeChange(event.target.checked)
        }
        className="mt-0.5 size-4 shrink-0 cursor-pointer accent-[#135DDD]"
      />
      {signup ? (
        <span>
          I agree to the <LegalPolicyLinks termsLabel="Terms & Conditions" />.
        </span>
      ) : (
        <span>Keep me signed in</span>
      )}
      {!signup && <input type="hidden" name="remember_me_choice" value={options.rememberMe ? "true" : "false"} />}
    </label>
  );
}

export function AuthProviderOptions({
  mode,
  options,
  disabled,
}: {
  mode: EAuthModes;
  options: TOAuthOption[];
  disabled: boolean;
}) {
  const microsoftLabel = `Microsoft ${mode === EAuthModes.SIGN_IN ? "sign-in" : "sign-up"} is not available`;
  return (
    <div className="flex items-center justify-center gap-4">
      {options
        .filter((option) => option.enabled !== false || (mode === EAuthModes.SIGN_IN && option.id === "google"))
        .map((option) => (
          <button
            key={option.id}
            type="button"
            aria-label={option.text}
            title={option.enabled === false ? `${option.text} is not available` : option.text}
            disabled={disabled || option.enabled === false}
            onClick={option.onClick}
            className="flex size-8 items-center justify-center"
          >
            {option.icon}
          </button>
        ))}
      <button
        type="button"
        disabled
        aria-label={microsoftLabel}
        title={microsoftLabel}
        className="grid size-6 grid-cols-2 gap-0.5"
      >
        <span className="bg-[#F25022]" />
        <span className="bg-[#7FBA00]" />
        <span className="bg-[#00A4EF]" />
        <span className="bg-[#FFB900]" />
      </button>
    </div>
  );
}

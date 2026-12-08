/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import React from "react";
import { observer } from "mobx-react";
import Link from "next/link";
import { useTranslation } from "@plane/i18n";
import { PageHead } from "@/components/core/page-title";
import { EAuthModes } from "@/helpers/authentication.helper";
import { useInstance } from "@/hooks/store/use-instance";

const authContentMap = {
  [EAuthModes.SIGN_IN]: {
    pageTitle: "Sign in",
    text: "auth.common.new_to_plane",
    linkText: "Sign up",
    linkHref: "/sign-up",
  },
  [EAuthModes.SIGN_UP]: {
    pageTitle: "Sign up",
    text: "auth.common.already_have_an_account",
    linkText: "Sign in",
    linkHref: "/sign-in",
  },
};

type AuthHeaderProps = {
  type: EAuthModes;
  centered?: boolean;
};

export const AuthHeader = observer(function AuthHeader({ type, centered = false }: AuthHeaderProps) {
  const { t } = useTranslation();
  // store
  const { config } = useInstance();
  // derived values
  const enableSignUpConfig = config?.enable_signup ?? false;

  return (
    <AuthHeaderBase
      centered={centered}
      pageTitle={t(authContentMap[type].pageTitle)}
      additionalAction={
        enableSignUpConfig &&
        !(centered && type === EAuthModes.SIGN_UP && config?.is_email_password_enabled) && (
          <div
            className={
              centered
                ? "order-last flex flex-wrap items-center justify-center gap-x-2 text-center text-13 font-medium text-tertiary"
                : "flex flex-col items-end text-center text-13 font-medium text-tertiary sm:flex-row sm:items-center sm:gap-2"
            }
          >
            <span className="text-body-sm-regular text-tertiary">{t(authContentMap[type].text)}</span>
            <Link
              href={authContentMap[type].linkHref}
              className="text-body-sm-semibold text-accent-primary hover:underline"
            >
              {t(authContentMap[type].linkText)}
            </Link>
          </div>
        )
      }
    />
  );
});

type TAuthHeaderBase = {
  pageTitle: string;
  additionalAction?: React.ReactNode;
  centered?: boolean;
};

export function AuthHeaderBase(props: TAuthHeaderBase) {
  const { pageTitle, additionalAction, centered = false } = props;
  return (
    <>
      <PageHead title={pageTitle + " - Clevdex"} />
      <div
        className={centered ? "contents" : "sticky top-0 flex w-full flex-shrink-0 items-center justify-between gap-6"}
      >
        <Link href="/" className={centered ? "self-center" : undefined}>
          <img
            src="/clevdex-logo.png"
            alt="Clevdex"
            className={
              centered ? "h-auto w-32 max-w-full object-contain" : "h-auto w-40 max-w-full object-contain sm:w-48"
            }
          />
        </Link>
        {additionalAction}
      </div>
    </>
  );
}

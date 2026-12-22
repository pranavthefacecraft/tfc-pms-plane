/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { validatePersonName } from "@plane/utils";

export function validateAccountName(fullName: string, currentLastName: string) {
  const suffix = currentLastName ? ` ${currentLastName}` : "";
  const split = fullName.indexOf(" ");
  const first =
    suffix && fullName.endsWith(suffix)
      ? fullName.slice(0, -suffix.length)
      : split < 0
        ? fullName
        : fullName.slice(0, split);
  const last = suffix && fullName.endsWith(suffix) ? currentLastName : split < 0 ? "" : fullName.slice(split + 1);
  const firstValidation = validatePersonName(first);
  const lastValidation = last ? validatePersonName(last) : true;
  const error =
    firstValidation === true && lastValidation === true
      ? null
      : typeof firstValidation === "string"
        ? firstValidation
        : typeof lastValidation === "string"
          ? lastValidation
          : "Enter a valid name.";
  return { first, last, error };
}

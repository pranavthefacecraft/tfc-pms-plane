/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// types
import { API_BASE_URL } from "@plane/constants";
import { isAxiosError } from "axios";
import type { ICsrfTokenData, IEmailCheckData, IEmailCheckResponse } from "@plane/types";
// helpers
// services
import { APIService } from "@/services/api.service";

export class AuthService extends APIService {
  constructor() {
    super(API_BASE_URL);
  }

  async requestCSRFToken(): Promise<ICsrfTokenData> {
    return this.get("/auth/get-csrf-token/")
      .then((response) => response.data)
      .catch((error) => {
        throw error;
      });
  }

  async sendSignupCode(email: string): Promise<{ resend_after: number; expires_in: number }> {
    const { csrf_token } = await this.requestCSRFToken();
    if (!csrf_token) throw new Error("CSRF token was not returned.");
    try {
      const response = await this.post("/auth/sign-up/code/", { email }, { headers: { "X-CSRFTOKEN": csrf_token } });
      return response.data;
    } catch (error) {
      throw isAxiosError(error) ? error.response?.data : error;
    }
  }

  async verifySignup(data: {
    email: string;
    full_name: string;
    password: string;
    code: string;
    accepted_terms: boolean;
    next_path?: string;
  }): Promise<{ redirect_url: string }> {
    const { csrf_token } = await this.requestCSRFToken();
    if (!csrf_token) throw new Error("CSRF token was not returned.");
    try {
      const response = await this.post("/auth/sign-up/verify/", data, { headers: { "X-CSRFTOKEN": csrf_token } });
      return response.data;
    } catch (error) {
      throw isAxiosError(error) ? error.response?.data : error;
    }
  }

  emailCheck = async (data: IEmailCheckData): Promise<IEmailCheckResponse> =>
    this.post("/auth/email-check/", data, { headers: {} })
      .then((response) => response?.data)
      .catch((error) => {
        throw error?.response?.data;
      });

  async sendResetPasswordLink(data: { email: string }): Promise<any> {
    return this.post(`/auth/forgot-password/`, data)
      .then((response) => response?.data)
      .catch((error) => {
        throw error?.response;
      });
  }

  async setPassword(token: string, data: { password: string }): Promise<any> {
    return this.post(`/auth/set-password/`, data, {
      headers: {
        "X-CSRFTOKEN": token,
      },
    })
      .then((response) => response?.data)
      .catch((error) => {
        throw error?.response?.data;
      });
  }

  async generateUniqueCode(data: { email: string }): Promise<any> {
    return this.post("/auth/magic-generate/", data, { headers: {} })
      .then((response) => response?.data)
      .catch((error) => {
        throw error?.response?.data;
      });
  }

  async signOut(baseUrl: string): Promise<any> {
    const data = await this.requestCSRFToken();
    const csrfToken = data?.csrf_token;

    if (!csrfToken) throw Error("CSRF token not found");

    const form = document.createElement("form");
    const element1 = document.createElement("input");

    form.method = "POST";
    form.action = `${baseUrl}/auth/sign-out/`;

    element1.value = csrfToken;
    element1.name = "csrfmiddlewaretoken";
    element1.type = "hidden";
    form.appendChild(element1);

    document.body.appendChild(form);

    form.submit();
  }
}

export function signupErrorMessage(error: unknown): string {
  if (error && typeof error === "object") {
    if ("error" in error && typeof error.error === "string") return error.error;
    if ("detail" in error && typeof error.detail === "string") return error.detail;
    if ("error_code" in error) {
      const messages: Record<string, string> = {
        "5000": "The instance is not configured. Please contact your administrator.",
        "5015": "Sign-up is disabled. Please contact your administrator.",
        "5021": "Please choose a stronger password.",
        "5025": "Email sending is not configured. Please contact your administrator.",
        "5030": "An account with this email already exists. Please sign in.",
        "5045": "Please enter a valid email address.",
        "5056": "Password sign-up is disabled. Please contact your administrator.",
        "5092": "Incorrect code. Please try again.",
        "5097": "Your code has expired. Please resend the code.",
        "5102": "Too many attempts. Please wait before requesting a new code.",
        "5900": "Please wait before trying again.",
      };
      return messages[String(error.error_code)] || "Could not verify your email. Please try again.";
    }
  }
  return "Could not complete the request. Please try again.";
}

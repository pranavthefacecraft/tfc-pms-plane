# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

import hashlib
import logging
import os
import secrets
from smtplib import SMTPException

from django.core.exceptions import ValidationError
from django.core.mail import EmailMultiAlternatives, get_connection
from django.core.validators import validate_email
from redis.exceptions import RedisError
from rest_framework.authentication import SessionAuthentication
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from plane.authentication.adapter.error import AUTHENTICATION_ERROR_CODES, AuthenticationException
from plane.authentication.provider.credentials.email import EmailProvider
from plane.authentication.rate_limit import AuthenticationThrottle
from plane.authentication.utils.host import base_host
from plane.authentication.utils.login import user_login
from plane.authentication.utils.redirection_path import get_redirection_path
from plane.authentication.utils.user_auth_workflow import post_user_auth_workflow
from plane.db.models import User, WorkspaceMemberInvite
from plane.license.models import Instance
from plane.license.utils.instance_value import get_configuration_value, get_email_configuration
from plane.settings.redis import redis_instance
from plane.utils.email import generate_plain_text_from_html, render_email_template
from plane.utils.path_validator import get_safe_redirect_url

logger = logging.getLogger(__name__)


def signup_error(name, email):
    raise AuthenticationException(
        error_code=AUTHENTICATION_ERROR_CODES[name],
        error_message=name,
        payload={"email": email},
    )


def signup_email(data):
    if not isinstance(data, dict) or not isinstance(data.get("email"), str):
        signup_error("INVALID_EMAIL_SIGN_UP", "")
    return data["email"].strip().lower()


def check_signup(email):
    try:
        validate_email(email)
    except ValidationError:
        signup_error("INVALID_EMAIL_SIGN_UP", email)
    instance = Instance.objects.first()
    if instance is None or not instance.is_setup_done:
        signup_error("INSTANCE_NOT_CONFIGURED", email)
    password_enabled, signup_enabled = get_configuration_value(
        [
            {"key": "ENABLE_EMAIL_PASSWORD", "default": os.environ.get("ENABLE_EMAIL_PASSWORD", "1")},
            {"key": "ENABLE_SIGNUP", "default": os.environ.get("ENABLE_SIGNUP", "1")},
        ]
    )
    if password_enabled == "0":
        signup_error("EMAIL_PASSWORD_AUTHENTICATION_DISABLED", email)
    if signup_enabled == "0" and not WorkspaceMemberInvite.objects.filter(email=email).exists():
        signup_error("SIGNUP_DISABLED", email)
    if User.objects.filter(email=email).exists():
        signup_error("USER_ALREADY_EXIST", email)


def signup_key(email):
    return "signup_verification:" + hashlib.sha256(email.encode()).hexdigest()


VERIFY_CODE = """
local token = redis.call('HGET', KEYS[1], 'token')
if not token then return -1 end
if token == ARGV[1] then
    redis.call('DEL', KEYS[1])
    return 1
end
local attempts = redis.call('HINCRBY', KEYS[1], 'attempts', 1)
if attempts >= 5 then
    redis.call('DEL', KEYS[1])
    return -2
end
return 0
"""

COUNT_SEND = """
local count = redis.call('INCR', KEYS[1])
if count == 1 then redis.call('EXPIRE', KEYS[1], 3600) end
return count
"""


def send_signup_code(email):
    config = get_email_configuration()
    host, username, password, port, tls, ssl, sender = config
    if not host:
        signup_error("SMTP_NOT_CONFIGURED", email)
    ri = redis_instance()
    key = signup_key(email)
    cooldown = key + ":cooldown"
    if not ri.set(cooldown, "1", ex=60, nx=True):
        signup_error("RATE_LIMIT_EXCEEDED", email)
    if int(ri.eval(COUNT_SEND, 1, key + ":sends")) > 3:
        signup_error("EMAIL_CODE_ATTEMPT_EXHAUSTED_SIGN_UP", email)
    token = f"{secrets.randbelow(1000000):06d}"
    try:
        html = render_email_template("emails/auth/signup_verification.html", {"code": token})
        connection = get_connection(
            host=host,
            port=int(port),
            username=username,
            password=password,
            use_tls=tls == "1",
            use_ssl=ssl == "1",
            timeout=15,
        )
        message = EmailMultiAlternatives(
            subject="Verify your Clevdex email address",
            body=generate_plain_text_from_html(html),
            from_email=sender,
            to=[email],
            connection=connection,
        )
        message.attach_alternative(html, "text/html")
        if message.send() != 1:
            raise SMTPException("Verification email was not sent.")
        with ri.pipeline() as pipeline:
            pipeline.delete(key)
            pipeline.hset(key, mapping={"token": token, "attempts": 0})
            pipeline.expire(key, 600)
            pipeline.execute()
    except (SMTPException, OSError, ValueError, RedisError):
        ri.delete(cooldown)
        raise


def create_verified_signup(request, email, password, full_name, code):
    check_signup(email)
    if not password or not full_name.strip() or len(full_name.strip()) > 50:
        signup_error("AUTHENTICATION_FAILED_SIGN_UP", email)
    if len(code) != 6 or not code.isascii() or not code.isdigit():
        signup_error("INVALID_MAGIC_CODE_SIGN_UP", email)
    provider = EmailProvider(
        request=request,
        key=email,
        code=password,
        is_signup=True,
        callback=post_user_auth_workflow,
        full_name=full_name,
    )
    provider.validate_password(email)
    result = int(redis_instance().eval(VERIFY_CODE, 1, signup_key(email), code))
    if result != 1:
        error = {-1: "EXPIRED_MAGIC_CODE_SIGN_UP", -2: "EMAIL_CODE_ATTEMPT_EXHAUSTED_SIGN_UP"}
        signup_error(error.get(result, "INVALID_MAGIC_CODE_SIGN_UP"), email)
    user = provider.authenticate()
    user.is_email_verified = True
    user.save(update_fields=["is_email_verified"])
    return user


class SignupCsrfAuthentication(SessionAuthentication):
    def authenticate(self, request):
        self.enforce_csrf(request)
        return super().authenticate(request)


class SignupCodeEndpoint(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [AuthenticationThrottle]
    authentication_classes = [SignupCsrfAuthentication]

    def post(self, request):
        try:
            email = signup_email(request.data)
            check_signup(email)
            send_signup_code(email)
            return Response({"resend_after": 60, "expires_in": 600})
        except AuthenticationException as exc:
            return Response(exc.get_error_dict(), status=400)
        except (SMTPException, OSError, ValueError, RedisError):
            logger.exception("Could not send signup verification email")
            return Response({"error": "Could not send the verification email. Please try again."}, status=503)


class SignupVerifyEndpoint(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [AuthenticationThrottle]
    authentication_classes = [SignupCsrfAuthentication]

    def post(self, request):
        try:
            email = signup_email(request.data)
            if any(
                not isinstance(request.data.get(field, ""), str)
                for field in ("password", "full_name", "code", "next_path")
            ):
                return Response({"error": "Please provide valid signup details."}, status=400)
            if request.data.get("accepted_terms") is not True:
                return Response({"error": "Please agree to the terms and privacy policy."}, status=400)
            user = create_verified_signup(
                request._request,
                email,
                request.data.get("password", ""),
                request.data.get("full_name", ""),
                request.data.get("code", "").strip(),
            )
            user_login(request=request._request, user=user, is_app=True)
            url = get_safe_redirect_url(
                base_url=base_host(request=request, is_app=True),
                next_path=request.data.get("next_path") or get_redirection_path(user),
                params={},
            )
            return Response({"redirect_url": url})
        except AuthenticationException as exc:
            return Response(exc.get_error_dict(), status=400)
        except RedisError:
            logger.exception("Could not verify signup code")
            return Response({"error": "Could not verify the code. Please try again."}, status=503)

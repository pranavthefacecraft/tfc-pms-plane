# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

from unittest.mock import Mock
from uuid import uuid4
from smtplib import SMTPException

import pytest
from django.core import mail
from rest_framework.test import APIClient, APIRequestFactory

from plane.authentication.adapter.error import AuthenticationException
from plane.authentication.views.app import signup_verification as verification
from plane.settings.redis import redis_instance


@pytest.fixture
def signup(monkeypatch):
    email = f"signup-{uuid4().hex}@example.com"
    monkeypatch.setattr(verification, "check_signup", Mock())
    monkeypatch.setattr(
        verification,
        "get_email_configuration",
        lambda: ("localhost", "", "", 25, "0", "0", "test@example.com"),
    )
    provider = Mock()
    user = Mock()
    provider.authenticate.return_value = user
    monkeypatch.setattr(verification, "EmailProvider", Mock(return_value=provider))
    ri = redis_instance()
    key = verification.signup_key(email)
    yield email, key, ri, provider, user
    ri.delete(key, key + ":cooldown", key + ":sends")


@pytest.mark.unit
def test_send_code_delivers_email_without_creating_user_and_enforces_cooldown(signup):
    email, key, ri, provider, _ = signup
    verification.send_signup_code(email)
    token = ri.hget(key, "token").decode()
    assert len(token) == 6 and token.isdigit()
    assert 0 < ri.ttl(key) <= 600
    assert mail.outbox[-1].to == [email]
    assert token in mail.outbox[-1].body
    provider.authenticate.assert_not_called()
    with pytest.raises(AuthenticationException) as error:
        verification.send_signup_code(email)
    assert error.value.error_code == 5900


@pytest.mark.unit
def test_correct_code_creates_verified_user_once_and_cannot_be_replayed(signup):
    email, key, ri, provider, user = signup
    ri.hset(key, mapping={"token": "012345", "attempts": 0})
    ri.expire(key, 600)
    result = verification.create_verified_signup(Mock(), email, "strong-password", "Jane Doe", "012345")
    assert result is user
    assert user.is_email_verified is True
    user.save.assert_called_once_with(update_fields=["is_email_verified"])
    provider.authenticate.assert_called_once()
    with pytest.raises(AuthenticationException) as error:
        verification.create_verified_signup(Mock(), email, "strong-password", "Jane Doe", "012345")
    assert error.value.error_code == 5097
    provider.authenticate.assert_called_once()


@pytest.mark.unit
def test_wrong_code_is_limited_to_five_attempts_and_never_creates_user(signup):
    email, key, ri, provider, _ = signup
    ri.hset(key, mapping={"token": "123456", "attempts": 0})
    ri.expire(key, 600)
    for attempt in range(5):
        with pytest.raises(AuthenticationException) as error:
            verification.create_verified_signup(Mock(), email, "strong-password", "Jane Doe", "999999")
        assert error.value.error_code == (5102 if attempt == 4 else 5092)
    assert not ri.exists(key)
    provider.authenticate.assert_not_called()


@pytest.mark.unit
@pytest.mark.parametrize("code", ["", "12345", "abcdef"])
def test_missing_or_invalid_code_cannot_bypass_signup(signup, code):
    email, _, _, provider, _ = signup
    with pytest.raises(AuthenticationException):
        verification.create_verified_signup(Mock(), email, "strong-password", "Jane Doe", code)
    provider.authenticate.assert_not_called()


@pytest.mark.unit
def test_resend_invalidates_old_code_and_caps_hourly_requests(signup, monkeypatch):
    email, key, ri, provider, _ = signup
    monkeypatch.setattr(verification.secrets, "randbelow", Mock(side_effect=[123456, 654321, 789012]))
    for send in range(3):
        ri.delete(key + ":cooldown")
        verification.send_signup_code(email)
        if send == 1:
            with pytest.raises(AuthenticationException) as error:
                verification.create_verified_signup(Mock(), email, "strong-password", "Jane Doe", "123456")
            assert error.value.error_code == 5092
            assert ri.hget(key, "token") == b"654321"
            provider.authenticate.assert_not_called()
    ri.delete(key + ":cooldown")
    with pytest.raises(AuthenticationException) as error:
        verification.send_signup_code(email)
    assert error.value.error_code == 5102


@pytest.mark.unit
def test_smtp_failure_is_explicit_and_does_not_create_user(signup, monkeypatch):
    email, key, ri, provider, _ = signup
    monkeypatch.setattr(verification, "get_email_configuration", lambda: ("", "", "", 25, "0", "0", "test@example.com"))
    with pytest.raises(AuthenticationException) as error:
        verification.send_signup_code(email)
    assert error.value.error_code == 5025
    assert not ri.exists(key)
    provider.authenticate.assert_not_called()


@pytest.mark.unit
def test_email_delivery_failure_returns_error_and_clears_cooldown(signup, monkeypatch):
    email, key, ri, provider, _ = signup
    monkeypatch.setattr(
        verification.EmailMultiAlternatives, "send", Mock(side_effect=SMTPException("SMTP unavailable"))
    )
    request = APIRequestFactory().post("/auth/sign-up/code/", {"email": email}, format="json")
    response = verification.SignupCodeEndpoint.as_view()(request)
    assert response.status_code == 503
    assert "Could not send" in response.data["error"]
    assert not ri.exists(key) and not ri.exists(key + ":cooldown")
    provider.authenticate.assert_not_called()


@pytest.mark.unit
def test_code_is_bound_to_email_and_cannot_be_used_after_expiry(signup):
    email, key, ri, provider, _ = signup
    ri.hset(key, mapping={"token": "123456", "attempts": 0})
    ri.expire(key, 600)
    with pytest.raises(AuthenticationException) as error:
        verification.create_verified_signup(Mock(), "other@example.com", "strong-password", "Jane Doe", "123456")
    assert error.value.error_code == 5097
    assert ri.hget(key, "attempts") == b"0"
    ri.expire(key, 0)
    with pytest.raises(AuthenticationException) as error:
        verification.create_verified_signup(Mock(), email, "strong-password", "Jane Doe", "123456")
    assert error.value.error_code == 5097
    provider.authenticate.assert_not_called()


@pytest.mark.unit
@pytest.mark.parametrize("field", ["email", "password", "full_name", "code", "next_path"])
def test_verification_rejects_null_fields_without_consuming_code(signup, field):
    email, key, ri, provider, _ = signup
    ri.hset(key, mapping={"token": "123456", "attempts": 0})
    data = {
        "email": email,
        "password": "strong-password",
        "full_name": "Jane Doe",
        "code": "123456",
        "accepted_terms": True,
        field: None,
    }
    request = APIRequestFactory().post("/auth/sign-up/verify/", data, format="json")
    response = verification.SignupVerifyEndpoint.as_view()(request)
    assert response.status_code == 400
    assert ri.hget(key, "token") == b"123456"
    provider.authenticate.assert_not_called()


@pytest.mark.unit
@pytest.mark.parametrize("endpoint", [verification.SignupCodeEndpoint, verification.SignupVerifyEndpoint])
def test_verification_endpoint_requires_csrf_token(endpoint):
    factory = APIRequestFactory(enforce_csrf_checks=True)
    request = factory.post("/auth/sign-up/verify/", {"email": "test@example.com"}, format="json")
    response = endpoint.as_view()(request)
    assert response.status_code == 403


@pytest.mark.unit
@pytest.mark.django_db
def test_verified_signup_creates_account_and_session_but_direct_signup_cannot_bypass(monkeypatch):
    from plane.authentication.views.app import email as email_view
    from plane.authentication.provider.credentials import email as email_provider
    from plane.authentication.adapter import base as adapter_base
    from plane.db.models import User

    instance = Mock(is_setup_done=True)
    monkeypatch.setattr(verification.Instance.objects, "first", lambda: instance)
    monkeypatch.setattr(email_view.Instance.objects, "first", lambda: instance)
    monkeypatch.setattr(verification, "get_configuration_value", lambda options: tuple("1" for _ in options))
    monkeypatch.setattr(email_provider, "get_configuration_value", lambda options: tuple("1" for _ in options))
    monkeypatch.setattr(adapter_base, "get_configuration_value", lambda options: tuple("1" for _ in options))
    monkeypatch.setattr(verification, "post_user_auth_workflow", Mock())
    email = f"verify-{uuid4().hex}@example.com"
    key = verification.signup_key(email)
    ri = redis_instance()
    client = APIClient(HTTP_USER_AGENT="Signup verification test")
    data = {
        "email": email,
        "full_name": "Jane Doe",
        "password": "A-long-Password9!",
        "accepted_terms": True,
        "next_path": "/onboarding",
    }
    response = client.post("/auth/sign-up/", data)
    assert response.status_code == 302
    assert not User.objects.filter(email=email).exists()
    response = client.post("/auth/sign-up/verify/", {**data, "code": "123456"}, format="json")
    assert response.status_code == 400
    assert not User.objects.filter(email=email).exists()
    ri.hset(key, mapping={"token": "123456", "attempts": 0})
    ri.expire(key, 600)
    try:
        response = client.post("/auth/sign-up/verify/", {**data, "code": "123456"}, format="json")
        assert response.status_code == 200, response.data
        user = User.objects.get(email=email)
        assert user.is_email_verified
        assert user.first_name == "Jane" and user.last_name == "Doe"
        assert user.check_password(data["password"])
        assert client.session["_auth_user_id"] == str(user.id)
        assert response.data["redirect_url"].endswith("/onboarding")
    finally:
        ri.delete(key)

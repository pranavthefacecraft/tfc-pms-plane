# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

from unittest.mock import Mock, patch

import pytest

from plane.authentication.adapter.credential import CredentialAdapter
from plane.authentication.adapter.error import AuthenticationException
from plane.authentication.provider.credentials.email import EmailProvider


@pytest.mark.unit
@pytest.mark.parametrize(
    ("full_name", "first_name", "last_name"),
    [
        ("  Jane Doe Smith  ", "Jane", "Doe Smith"),
        ("Jane", "Jane", ""),
        ("", "", ""),
    ],
)
def test_signup_preserves_optional_full_name(full_name, first_name, last_name):
    request = Mock(POST={"full_name": full_name})
    with (
        patch(
            "plane.authentication.provider.credentials.email.get_configuration_value",
            return_value=("1",),
        ),
        patch("plane.authentication.provider.credentials.email.User") as user,
        patch.object(CredentialAdapter, "set_user_data") as set_user_data,
    ):
        user.objects.filter.return_value.exists.return_value = False
        provider = EmailProvider(request, key="jane@example.com", is_signup=True)
        provider.set_user_data()
        data = set_user_data.call_args.args[0]
        assert data["user"]["first_name"] == first_name
        assert data["user"]["last_name"] == last_name


@pytest.mark.unit
def test_signup_rejects_overlong_full_name():
    with patch(
        "plane.authentication.provider.credentials.email.get_configuration_value",
        return_value=("1",),
    ):
        provider = EmailProvider(
            Mock(POST={"full_name": "a" * 51}),
            key="jane@example.com",
            is_signup=True,
        )
        with pytest.raises(AuthenticationException):
            provider.set_user_data()

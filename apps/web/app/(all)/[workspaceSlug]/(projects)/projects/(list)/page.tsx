/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { Navigate, useLocation, useParams } from "react-router";

export default function LegacyProjectsPage() {
  const { workspaceSlug } = useParams();
  const { search } = useLocation();
  return <Navigate to={`/${workspaceSlug}/all-projects/${search}`} replace />;
}

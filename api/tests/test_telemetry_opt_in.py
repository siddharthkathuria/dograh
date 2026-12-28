import os
import subprocess
import sys

import pytest


@pytest.mark.parametrize(
    ("mode", "telemetry", "key"),
    [("oss", "false", "None"), ("oss", "true", "phc_x"), ("saas", "false", "phc_x")],
)
def test_self_hosted_sends_usage_data_only_when_opted_in(mode, telemetry, key):
    # constants.py reads the environment on import, so each case is a new process.
    result = subprocess.run(
        [
            sys.executable,
            "-c",
            "from api.constants import POSTHOG_API_KEY as k; print(k)",
        ],
        env={
            **os.environ,
            "DEPLOYMENT_MODE": mode,
            "ENABLE_TELEMETRY": telemetry,
            "POSTHOG_API_KEY": "phc_x",
        },
        capture_output=True,
        text=True,
        check=True,
    )
    assert result.stdout.strip().splitlines()[-1] == key

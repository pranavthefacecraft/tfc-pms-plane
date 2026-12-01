import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest


@unittest.skipUnless(os.name == "posix" and shutil.which("bash"), "Deployment runs on Linux with bash")
class DeployServiceTests(unittest.TestCase):
    revision = "a" * 40
    image = "sha256:" + "b" * 64
    previous = "sha256:" + "c" * 64
    manifest = "sha256:" + "d" * 64

    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.directory = Path(temporary.name)
        source = (Path(__file__).parent / "deploy-web.sh").read_text()
        self.script = self.directory / "deploy.sh"
        self.script.write_text(source.replace("cd /opt/tfcpms", f'cd "{self.directory}"'))
        self.bin = self.directory / "bin"
        self.bin.mkdir()
        self.command(
            "docker",
            r"""
echo "docker $*" >> commands
case "$1 $2" in
  "image inspect") echo "$IMAGE" ;;
  "compose ps") echo "$SERVICE-container" ;;
  "compose up") cp next-image running-image ;;
  "inspect "*)
    case "$*" in
      *Config.Image*) echo "$REPOSITORY:latest" ;;
      *State.Health.Status*) echo healthy ;;
      *) cat running-image ;;
    esac
    ;;
  "tag "*)
    if [[ "$3" == "$REPOSITORY:latest" ]]; then
      if [[ "$2" == "$REPOSITORY:rollback-"* ]]; then
        echo "$PREVIOUS" > next-image
      else
        echo "$IMAGE" > next-image
      fi
    fi
    ;;
  "exec "*)
    if [[ "$FAIL_HEALTH" == 1 && "$(cat running-image)" == "$IMAGE" ]]; then exit 1; fi
    ;;
  *) echo "Unexpected docker command: $*" >&2; exit 1 ;;
esac
""",
        )
        self.command(
            "curl",
            """
echo "curl $*" >> commands
if [[ "$FAIL_PUBLIC" == 1 && "$*" == *"/live/health/"* ]]; then exit 1; fi
""",
        )
        self.command("sleep", "exit 0\n")
        (self.directory / "running-image").write_text(self.previous + "\n")

    def command(self, name, body):
        path = self.bin / name
        path.write_text("#!/usr/bin/env bash\nset -eu\n" + body)
        path.chmod(0o755)

    def deploy(self, service="live", fail_health=False, fail_public=False, image=None, default_service=False):
        environment = {
            **os.environ,
            "PATH": f"{self.bin}:{os.environ['PATH']}",
            "SERVICE": service,
            "REPOSITORY": "tfcpms/plane-live" if service == "live" else "tfcpms/plane-frontend",
            "IMAGE": image or self.image,
            "PREVIOUS": self.previous,
            "FAIL_HEALTH": "1" if fail_health else "0",
            "FAIL_PUBLIC": "1" if fail_public else "0",
        }
        return subprocess.run(
            ["bash", str(self.script), self.revision, self.image, self.manifest]
            + ([] if default_service else [service]),
            cwd=self.directory,
            env=environment,
            capture_output=True,
            text=True,
            timeout=15,
        )

    def test_deploys_live_with_internal_and_public_readiness_checks(self):
        result = self.deploy()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual((self.directory / "running-image").read_text().strip(), self.image)
        commands = (self.directory / "commands").read_text()
        self.assertIn("compose up -d --no-deps --no-build --pull never live", commands)
        self.assertIn("docker exec live-container node", commands)
        self.assertIn("https://tfcpms.tfcmockup.com/live/health/", commands)
        self.assertNotIn("--pull never web", commands)

    def test_restores_previous_live_image_after_failed_readiness(self):
        for failure in ("fail_health", "fail_public"):
            with self.subTest(failure=failure):
                result = self.deploy(**{failure: True})
                self.assertNotEqual(result.returncode, 0)
                self.assertIn("Previous live image restored", result.stderr)
                self.assertEqual((self.directory / "running-image").read_text().strip(), self.previous)

    def test_web_remains_the_default_service(self):
        result = self.deploy("web", default_service=True)
        self.assertEqual(result.returncode, 0, result.stderr)
        commands = (self.directory / "commands").read_text()
        self.assertIn("compose up -d --no-deps --no-build --pull never web", commands)
        self.assertNotIn("docker exec", commands)

    def test_rejects_mismatched_live_image_before_restarting(self):
        result = self.deploy(image="sha256:" + "e" * 64)
        self.assertNotEqual(result.returncode, 0)
        self.assertNotIn("compose up", (self.directory / "commands").read_text())
        self.assertEqual((self.directory / "running-image").read_text().strip(), self.previous)

    def test_preserves_rollback_tag_when_live_release_is_already_running(self):
        (self.directory / "running-image").write_text(self.image + "\n")
        result = self.deploy()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("preserving the existing rollback tag", result.stdout)
        commands = (self.directory / "commands").read_text()
        self.assertNotIn("docker tag", commands)
        self.assertNotIn("compose up", commands)


if __name__ == "__main__":
    unittest.main()

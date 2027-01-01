# Original: web/validation/quickstart/run.cjs
import json
from pathlib import Path
import tempfile
import unittest

import doctor


class DoctorTest(unittest.TestCase):
    def test_probes_cannot_satisfy_screen_requirement(self):
        baseline = json.loads((doctor.ROOT / "tools/blood-abi/baseline.json").read_text())
        usage = {mod: {e["name"]: 0 for e in spec["exports"]} for mod, spec in baseline.items()}
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp)
            port = out / "port"
            port.mkdir()
            screens = port / "screen-usage.json"
            screens.write_text(json.dumps(usage))
            usage["update_key"]["update_key_mix"] = 12
            (port / "blood-usage.json").write_text(json.dumps(usage))
            with self.assertRaisesRegex(SystemExit, "update_key_mix"):
                doctor.audit(out, ["update_key_mix"])
            screens.write_text(json.dumps(usage))
            doctor.audit(out, ["update_key_mix"])
            del usage["hex"]["hex_distance"]
            screens.write_text(json.dumps(usage))
            with self.assertRaisesRegex(ValueError, "hex_distance"):
                doctor.audit(out)


if __name__ == "__main__":
    unittest.main()

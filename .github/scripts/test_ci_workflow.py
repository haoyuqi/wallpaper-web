from pathlib import Path
import unittest


WORKFLOWS = Path(__file__).parents[1] / 'workflows'


class CiWorkflowTest(unittest.TestCase):
    def test_daily_schedule_reuses_ci_without_changing_other_triggers(self):
        ci = (WORKFLOWS / 'ci.yml').read_text()
        daily = (WORKFLOWS / 'daily-full-test.yml').read_text()
        coverage = (WORKFLOWS / 'coverage-badge.yml').read_text()

        self.assertIn('name: CI\n', ci)
        self.assertIn('  workflow_dispatch:', ci)
        self.assertIn('  workflow_call:', ci)
        self.assertNotIn('  schedule:', ci)
        self.assertIn('    name: CI result', ci)
        self.assertNotIn('run-name:', ci)

        self.assertTrue(daily.startswith('name: Daily full test\n'))
        self.assertEqual(1, daily.count('  schedule:'))
        self.assertIn('- cron: "21 19 * * *"', daily)
        self.assertIn('    uses: ./.github/workflows/ci.yml', daily)
        self.assertNotIn('concurrency:', daily)

        self.assertIn('workflows: [CI, Daily full test]', coverage)


if __name__ == '__main__':
    unittest.main()

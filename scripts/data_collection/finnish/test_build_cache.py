"""Regression tests for the paginated Finnish roster source."""

import json
import unittest
from unittest.mock import Mock, patch

import build_cache
import validate_finnish_players


def page(player_ids, total):
    return Mock(
        json=Mock(return_value={"data": [{"playerId": pid} for pid in player_ids], "total": total})
    )


class MasterRosterTests(unittest.TestCase):
    def test_counts_raw_rows_for_pagination_and_deduplicates_player_ids(self):
        with patch.object(
            build_cache.requests,
            "get",
            side_effect=[page([*range(1, 100), 99], 102), page([99, 100], 102), page([101], 1)],
        ) as get:
            players, complete = build_cache.get_master_finnish_players()

        self.assertTrue(complete)
        self.assertEqual(set(players), set(range(1, 102)))
        self.assertEqual(players[101]["position"], "G")
        params = [call.kwargs["params"] for call in get.call_args_list]
        self.assertEqual([param["start"] for param in params], [0, 100, 0])
        for param in params:
            self.assertEqual(param["limit"], 100)
            self.assertEqual(
                json.loads(param["sort"]), [{"property": "playerId", "direction": "ASC"}]
            )

    def test_incomplete_sources_cannot_authorize_pruning(self):
        for broken_page in [page([], 101), page([101], 102), page([1], 101), page([None], 101)]:
            with self.subTest(payload=broken_page.json()):
                with patch.object(
                    build_cache.requests,
                    "get",
                    side_effect=[page(range(1, 101), 101), broken_page, page([102], 1)],
                ):
                    players, complete = build_cache.get_master_finnish_players()

                self.assertFalse(complete)
                self.assertEqual(set(players), {102})

    def test_validator_checks_players_beyond_first_page(self):
        with (
            patch.object(
                build_cache.requests,
                "get",
                side_effect=[page(range(1, 101), 101), page([101], 101), page([102], 1)],
            ),
            patch.object(
                validate_finnish_players,
                "load_json",
                return_value={str(pid): {} for pid in [*range(1, 101), 102]},
            ),
        ):
            missing, _, _ = validate_finnish_players.validate_cache()

        self.assertEqual(set(missing), {101})
        self.assertEqual(missing[101]["position"], "N/A")

    def test_validator_rejects_an_incomplete_master_list(self):
        with (
            patch.object(
                build_cache.requests,
                "get",
                side_effect=[page(range(1, 101), 101), page([], 101), page([102], 1)],
            ),
            patch.object(validate_finnish_players, "load_json", return_value={}),
        ):
            self.assertEqual(validate_finnish_players.validate_cache(), (None, None, None))


if __name__ == "__main__":
    unittest.main()

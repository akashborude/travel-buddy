from datetime import date

import pytest

from app.core.weekend import is_this_weekend, weekend_range

# 2026-10-26 is a Monday
SAT, SUN = date(2026, 10, 31), date(2026, 11, 1)


@pytest.mark.parametrize("today", [date(2026, 10, d) for d in range(26, 31)])  # Mon..Fri
def test_weekdays_point_to_coming_weekend(today):
    assert weekend_range(today) == (SAT, SUN)


def test_saturday_is_current_weekend():
    assert weekend_range(SAT) == (SAT, SUN)


def test_sunday_is_current_weekend():
    assert weekend_range(SUN) == (SAT, SUN)


def test_is_this_weekend_rules():
    mon = date(2026, 10, 26)
    assert is_this_weekend(SAT, status="open", seats_left=5, today=mon)
    assert is_this_weekend(SUN, status="open", seats_left=1, today=mon)
    assert not is_this_weekend(SAT, status="open", seats_left=0, today=mon)  # sold out: no fake scarcity
    assert not is_this_weekend(SAT, status="closed", seats_left=5, today=mon)
    assert not is_this_weekend(date(2026, 10, 30), status="open", seats_left=5, today=mon)  # Friday
    assert not is_this_weekend(date(2026, 11, 7), status="open", seats_left=5, today=mon)  # next weekend
    assert not is_this_weekend(SAT, status="open", seats_left=5, today=SUN)  # Saturday already passed on Sunday

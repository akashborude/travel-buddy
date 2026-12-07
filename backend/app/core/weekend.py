"""'This weekend' rules (IST). MERGE NOTE: may be merged into app/core/timeutil.py."""

from datetime import date, timedelta

from app.core.timeutil import today_ist


def weekend_range(today: date | None = None) -> tuple[date, date]:
    """Mon-Fri -> the coming Saturday/Sunday. Sat/Sun -> the current weekend."""
    today = today or today_ist()
    wd = today.weekday()  # Mon=0 ... Sun=6
    if wd == 6:
        saturday = today - timedelta(days=1)
    else:
        saturday = today + timedelta(days=5 - wd)
    return saturday, saturday + timedelta(days=1)


def is_this_weekend(start_date: date, *, status: str, seats_left: int, today: date | None = None) -> bool:
    if status != "open" or seats_left <= 0:
        return False
    sat, sun = weekend_range(today)
    today = today or today_ist()
    return sat <= start_date <= sun and start_date >= today

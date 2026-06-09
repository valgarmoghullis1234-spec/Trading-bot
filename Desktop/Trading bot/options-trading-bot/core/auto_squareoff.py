"""
Auto Square-Off — Scheduled 3:10 PM square-off with backup at 3:12 PM.

Uses threading.Timer to schedule forced closure of all open positions.
Backup check ensures nothing slips through.
"""

import logging
import threading
from datetime import datetime, time as dt_time, timedelta
from typing import Optional, Callable

import pytz

from config import AUTO_SQUAREOFF_TIME, BACKUP_SQUAREOFF_TIME, SYSTEM_LOCK_TIME

IST = pytz.timezone("Asia/Kolkata")
logger = logging.getLogger("auto_squareoff")


def _parse_time(time_str: str) -> dt_time:
    """Parse HH:MM string to time object."""
    parts = time_str.split(":")
    return dt_time(int(parts[0]), int(parts[1]))


class AutoSquareOff:
    """
    Schedules forced square-off of all positions at configured times.

    Primary: 3:10 PM IST
    Backup:  3:12 PM IST (catches anything missed by primary)
    Lock:    3:15 PM IST (all order functions disabled)
    """

    def __init__(
        self,
        exit_all_callback: Callable[[], list],
        position_count_callback: Callable[[], int],
        squareoff_time: str = AUTO_SQUAREOFF_TIME,
        backup_time: str = BACKUP_SQUAREOFF_TIME,
        lock_time: str = SYSTEM_LOCK_TIME,
    ):
        """
        Args:
            exit_all_callback: Function that closes all positions, returns list of results
            position_count_callback: Function that returns number of open positions
            squareoff_time: Primary square-off time (HH:MM)
            backup_time: Backup square-off time (HH:MM)
            lock_time: System lock time (HH:MM)
        """
        self.exit_all = exit_all_callback
        self.get_position_count = position_count_callback
        self.squareoff_time = _parse_time(squareoff_time)
        self.backup_time = _parse_time(backup_time)
        self.lock_time = _parse_time(lock_time)

        self._primary_timer: Optional[threading.Timer] = None
        self._backup_timer: Optional[threading.Timer] = None
        self._scheduled = False
        self._squareoff_done = False

    def schedule(self):
        """
        Schedule both primary and backup square-off timers.
        Call this once at market open.
        """
        if self._scheduled:
            logger.warning("Square-off already scheduled")
            return

        now = datetime.now(IST)
        today = now.date()

        # Calculate seconds until primary square-off
        primary_dt = datetime.combine(today, self.squareoff_time)
        primary_dt = IST.localize(primary_dt)
        primary_seconds = (primary_dt - now).total_seconds()

        # Calculate seconds until backup square-off
        backup_dt = datetime.combine(today, self.backup_time)
        backup_dt = IST.localize(backup_dt)
        backup_seconds = (backup_dt - now).total_seconds()

        if primary_seconds > 0:
            self._primary_timer = threading.Timer(
                primary_seconds, self._execute_primary_squareoff
            )
            self._primary_timer.daemon = True
            self._primary_timer.name = "squareoff-primary"
            self._primary_timer.start()
            logger.info(
                "Primary square-off scheduled at %s (in %.0f seconds)",
                self.squareoff_time.strftime("%H:%M"), primary_seconds,
            )
        else:
            logger.warning("Primary square-off time already passed — executing now")
            self._execute_primary_squareoff()

        if backup_seconds > 0:
            self._backup_timer = threading.Timer(
                backup_seconds, self._execute_backup_squareoff
            )
            self._backup_timer.daemon = True
            self._backup_timer.name = "squareoff-backup"
            self._backup_timer.start()
            logger.info(
                "Backup square-off scheduled at %s (in %.0f seconds)",
                self.backup_time.strftime("%H:%M"), backup_seconds,
            )

        self._scheduled = True

    def _execute_primary_squareoff(self):
        """Execute the primary 3:10 PM square-off."""
        logger.info("=== PRIMARY SQUARE-OFF TRIGGERED (3:10 PM) ===")

        open_count = self.get_position_count()
        if open_count == 0:
            logger.info("No open positions — nothing to square off")
            self._squareoff_done = True
            return

        logger.info("Closing %d open position(s)...", open_count)

        try:
            results = self.exit_all()
            closed = len(results) if results else 0
            logger.info(
                "Primary square-off complete: %d/%d positions closed",
                closed, open_count,
            )

            if closed >= open_count:
                self._squareoff_done = True
            else:
                logger.warning(
                    "Primary square-off incomplete: %d positions remain",
                    open_count - closed,
                )
        except Exception as e:
            logger.critical("Primary square-off FAILED: %s", e)

    def _execute_backup_squareoff(self):
        """Execute the backup 3:12 PM square-off check."""
        logger.info("=== BACKUP SQUARE-OFF CHECK (3:12 PM) ===")

        if self._squareoff_done:
            open_count = self.get_position_count()
            if open_count == 0:
                logger.info("Backup check: all positions already closed")
                return

        open_count = self.get_position_count()
        if open_count == 0:
            logger.info("Backup check: no open positions")
            self._squareoff_done = True
            return

        logger.warning(
            "BACKUP SQUARE-OFF: %d positions still open — forcing closure",
            open_count,
        )

        try:
            results = self.exit_all()
            closed = len(results) if results else 0
            logger.info(
                "Backup square-off: %d/%d positions closed",
                closed, open_count,
            )

            remaining = self.get_position_count()
            if remaining > 0:
                logger.critical(
                    "CRITICAL: %d positions STILL OPEN after backup square-off!",
                    remaining,
                )
            else:
                self._squareoff_done = True
        except Exception as e:
            logger.critical("Backup square-off FAILED: %s", e)

    def cancel(self):
        """Cancel scheduled timers."""
        if self._primary_timer and self._primary_timer.is_alive():
            self._primary_timer.cancel()
            logger.info("Primary square-off timer cancelled")

        if self._backup_timer and self._backup_timer.is_alive():
            self._backup_timer.cancel()
            logger.info("Backup square-off timer cancelled")

        self._scheduled = False

    def force_squareoff_now(self):
        """Manually trigger immediate square-off."""
        logger.info("=== MANUAL SQUARE-OFF TRIGGERED ===")
        open_count = self.get_position_count()
        if open_count == 0:
            logger.info("No open positions")
            return []

        try:
            results = self.exit_all()
            self._squareoff_done = True
            return results
        except Exception as e:
            logger.critical("Manual square-off FAILED: %s", e)
            return []

    @property
    def is_squareoff_done(self) -> bool:
        return self._squareoff_done

    @property
    def is_scheduled(self) -> bool:
        return self._scheduled

    def reset(self):
        """Reset for a new trading day."""
        self.cancel()
        self._squareoff_done = False
        self._scheduled = False
        logger.info("Auto square-off reset for new session")

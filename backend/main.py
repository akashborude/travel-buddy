"""Compatibility entrypoint: uvicorn main:app serves the existing TravelBuddy API."""

from app.main import app

__all__ = ["app"]

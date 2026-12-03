import os
import sys
import pytest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app import create_app
from app.config import TestingConfig
from app.extensions import db
from app.seed import seed_demo_data


@pytest.fixture
def app():
    application = create_app(TestingConfig)
    with application.app_context():
        yield application
        db.session.remove()
        db.drop_all()


@pytest.fixture
def seeded_app(app):
    with app.app_context():
        seed_demo_data(force=True)
    return app


@pytest.fixture
def client(seeded_app):
    return seeded_app.test_client()


@pytest.fixture
def empty_client(app):
    app.config["DEMO_MODE"] = False
    return app.test_client()

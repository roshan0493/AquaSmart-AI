import logging
from flask import Flask
from app.config import Config
from app.extensions import cors, db, migrate
from app.routes import register_blueprints
from app.seed import seed_demo_data
from app.utils.errors import register_error_handlers


def create_app(config_class=Config):
    flask_app = Flask(__name__)
    flask_app.config.from_object(config_class)

    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    )

    db.init_app(flask_app)
    migrate.init_app(flask_app, db)
    cors.init_app(
        flask_app,
        resources={
            r"/api/*": {"origins": flask_app.config.get("CORS_ORIGINS", ["http://localhost:5173"])}
        },
    )

    register_blueprints(flask_app)
    register_error_handlers(flask_app)

    with flask_app.app_context():
        import app.models  # noqa: F401
        db.create_all()
        if not flask_app.config.get("TESTING"):
            seed_demo_data()

    return flask_app

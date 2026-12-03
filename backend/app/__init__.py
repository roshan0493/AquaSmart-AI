import logging
from flask import Flask
from sqlalchemy import text
from app.config import Config
from app.extensions import cors, db, migrate
from app.routes import register_blueprints
from app.seed import seed_demo_data
from app.utils.errors import register_error_handlers


def _ensure_farm_columns():
    """Safely add geospatial/soil columns to existing SQLite farms table without erasing data."""
    try:
        cols = {
            row[1]
            for row in db.session.execute(text("PRAGMA table_info(farms)")).fetchall()
        }
    except Exception:
        return

    new_cols = {
        "soil_source": "VARCHAR(120)",
        "clay_pct": "FLOAT",
        "sand_pct": "FLOAT",
        "silt_pct": "FLOAT",
        "soc_g_kg": "FLOAT",
        "drought_index": "FLOAT",
        "drought_status": "VARCHAR(80)",
        "geocode_source": "VARCHAR(80)",
    }
    added = False
    for col_name, col_type in new_cols.items():
        if col_name not in cols:
            db.session.execute(text(f"ALTER TABLE farms ADD COLUMN {col_name} {col_type}"))
            added = True
    if added:
        db.session.commit()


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
        _ensure_farm_columns()
        if not flask_app.config.get("TESTING"):
            seed_demo_data()

    return flask_app

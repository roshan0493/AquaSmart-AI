from app.routes.ai import ai_bp
from app.routes.analytics import analytics_bp
from app.routes.crops import crops_bp
from app.routes.dashboard import dashboard_bp
from app.routes.farms import farms_bp
from app.routes.health import health_bp
from app.routes.irrigation import irrigation_bp
from app.routes.sensors import sensors_bp
from app.routes.weather import weather_bp


def register_blueprints(app):
    app.register_blueprint(health_bp)
    app.register_blueprint(dashboard_bp)
    app.register_blueprint(farms_bp)
    app.register_blueprint(crops_bp)
    app.register_blueprint(sensors_bp)
    app.register_blueprint(irrigation_bp)
    app.register_blueprint(weather_bp)
    app.register_blueprint(analytics_bp)
    app.register_blueprint(ai_bp)

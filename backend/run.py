import os
from app import create_app

app = create_app()

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    debug = app.config.get("FLASK_ENV") == "development"
    use_reloader = os.environ.get("FLASK_USE_RELOADER", "true").lower() == "true"
    app.run(host="127.0.0.1", port=port, debug=debug, use_reloader=use_reloader)

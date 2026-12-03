import logging
from flask import jsonify
from sqlalchemy.exc import SQLAlchemyError

logger = logging.getLogger(__name__)


class ApiError(Exception):
    def __init__(self, message: str, status_code: int = 400, code: str = "BAD_REQUEST"):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.code = code


def register_error_handlers(app):
    @app.errorhandler(ApiError)
    def handle_api_error(err: ApiError):
        return (
            jsonify(
                {
                    "success": False,
                    "error": err.message,
                    "error_detail": {"code": err.code, "message": err.message},
                }
            ),
            err.status_code,
        )

    @app.errorhandler(404)
    def handle_404(_err):
        return (
            jsonify(
                {
                    "success": False,
                    "error": "Resource not found",
                    "error_detail": {"code": "NOT_FOUND", "message": "Resource not found"},
                }
            ),
            404,
        )

    @app.errorhandler(405)
    def handle_405(_err):
        return (
            jsonify(
                {
                    "success": False,
                    "error": "Method not allowed",
                    "error_detail": {"code": "METHOD_NOT_ALLOWED", "message": "Method not allowed"},
                }
            ),
            405,
        )

    @app.errorhandler(SQLAlchemyError)
    def handle_db_error(err):
        logger.exception("Database error: %s", err)
        return (
            jsonify(
                {
                    "success": False,
                    "error": "A database error occurred.",
                    "error_detail": {
                        "code": "DATABASE_ERROR",
                        "message": "A database error occurred.",
                    },
                }
            ),
            500,
        )

    @app.errorhandler(Exception)
    def handle_unexpected_error(err):
        logger.exception("Unhandled error: %s", err)
        return (
            jsonify(
                {
                    "success": False,
                    "error": "Internal server error",
                    "error_detail": {"code": "INTERNAL_ERROR", "message": "Internal server error"},
                }
            ),
            500,
        )

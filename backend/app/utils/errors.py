class ApiError(Exception):
    """Operational error with an HTTP status code, mirrors the original
    Node ApiError class so route handlers can `raise ApiError(404, "Not found")`.
    """

    def __init__(self, status_code, message):
        super().__init__(message)
        self.status_code = status_code
        self.message = message
        self.is_operational = True

def api_response(status_code, data=None, message="Success"):
    """Builds the same JSON shape the original Node ApiResponse class produced:
    { success, message, data } - or, for auth endpoints that return a
    token + user, a flattened { success, message, token, user } object.
    The React frontend already unwraps both shapes defensively.
    """
    body = {
        "success": status_code < 400,
        "message": message,
    }

    if isinstance(data, dict) and "token" in data and "user" in data:
        body["token"] = data["token"]
        body["user"] = data["user"]
    else:
        body["data"] = data

    return body, status_code

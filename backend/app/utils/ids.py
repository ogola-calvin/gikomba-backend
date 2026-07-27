import secrets


def gen_id():
    """24-char hex id, same shape as a Mongo ObjectId string, so the
    React frontend (which keys everything off `_id`) doesn't notice the
    swap from MongoDB to SQLite.
    """
    return secrets.token_hex(12)

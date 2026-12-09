import hashlib
import json
import os
import re
import secrets
import sqlite3
import sys
import time
from contextlib import closing, contextmanager
from getpass import getpass
from pathlib import Path

from flask import Flask, abort, g, jsonify, redirect, request, send_from_directory
from werkzeug.security import check_password_hash, generate_password_hash

PUBLIC = Path(__file__).resolve().parent / "public"
DATABASE = Path(os.environ.get("COZY_DATABASE", "data/cozyweb.sqlite3")).resolve()
ORIGIN = os.environ.get("COZY_ORIGIN", "http://127.0.0.1:8074")
SECURE = ORIGIN.startswith("https://")
COOKIE = "__Host-cozyweb-session" if SECURE else "cozyweb-session"
SESSION_AGE = 30 * 24 * 60 * 60
MAX_SAVE_BYTES = 512 * 1024
MAX_POKEROGUE_SAVE_BYTES = 8 * 1024 * 1024
SAVE_REQUEST_OVERHEAD = 16 * 1024
POKEROGUE_ASSET_SOURCE = (
    "https://raw.githubusercontent.com/pagefaultgames/pokerogue-assets/"
    "b7ce1013491141864da412fa733d5ac585b5d453/"
)
GAMES = {
    "2048", "hexgl", "radius-raid", "cinderwatch", "mah", "cadenza", "pokerogue",
}
ACCOUNT_NAME = "cozy"
SAVE_KEY = re.compile(r"[-.A-Za-z0-9_]{1,80}\Z")
PASSWORD_METHOD = "pbkdf2:sha256:1000000"
DUMMY_PASSWORD = generate_password_hash(secrets.token_hex(32), method=PASSWORD_METHOD)

app = Flask(__name__, static_folder=None)
app.config["MAX_CONTENT_LENGTH"] = MAX_SAVE_BYTES + SAVE_REQUEST_OVERHEAD


def connect():
    db = sqlite3.connect(DATABASE, timeout=10, isolation_level=None)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys = ON")
    return db


def initialize():
    DATABASE.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    with closing(connect()) as db:
        db.execute("PRAGMA journal_mode = WAL")
        db.executescript("""
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY,
                username TEXT NOT NULL UNIQUE COLLATE NOCASE,
                password_hash TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS sessions (
                digest TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                expires_at INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
            CREATE TABLE IF NOT EXISTS saves (
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                game TEXT NOT NULL,
                revision INTEGER NOT NULL,
                data TEXT NOT NULL,
                updated_at INTEGER NOT NULL,
                PRIMARY KEY (user_id, game)
            );
            CREATE TABLE IF NOT EXISTS auth_limits (
                ip TEXT NOT NULL,
                window INTEGER NOT NULL,
                attempts INTEGER NOT NULL,
                PRIMARY KEY (ip, window)
            );
        """)


def db():
    if "db" not in g:
        g.db = connect()
    return g.db


@app.teardown_appcontext
def close_db(_error):
    if "db" in g:
        g.db.close()


@contextmanager
def write():
    connection = db()
    connection.execute("BEGIN IMMEDIATE")
    try:
        yield connection
    except BaseException:
        connection.rollback()
        raise
    else:
        connection.commit()


def error(message, status):
    return jsonify(error=message), status


@app.before_request
def require_same_origin():
    if not request.path.startswith("/api/"):
        return None
    if request.method not in ("GET", "HEAD", "OPTIONS"):
        if request.headers.get("Origin") != ORIGIN:
            return error("请求来源无法验证，请从游戏厅重新打开。", 403)
        if not request.is_json:
            return error("请求格式有误。", 415)
        if request.endpoint == "saves" and request.view_args["game"] == "pokerogue":
            request.max_content_length = MAX_POKEROGUE_SAVE_BYTES + SAVE_REQUEST_OVERHEAD
    return None


@app.after_request
def response_headers(response):
    if request.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "same-origin"
    response.headers["X-Frame-Options"] = "DENY"
    connect_sources = "'self'"
    if request.endpoint == "play" and request.view_args["game"] == "pokerogue":
        connect_sources += f" {POKEROGUE_ASSET_SOURCE}"
    response.headers["Content-Security-Policy"] = (
        "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; "
        f"connect-src {connect_sources}; form-action 'self'"
    )
    return response


@app.errorhandler(413)
def too_large(_error):
    return error("存档超过大小限制。", 413)


def cookie_digest():
    token = request.cookies.get(COOKIE, "")
    if not token or len(token) > 80:
        return None
    return hashlib.sha256(token.encode()).hexdigest()


def current_user():
    return db().execute("""
        SELECT users.id, users.username
        FROM sessions JOIN users ON users.id = sessions.user_id
        WHERE sessions.digest = ? AND sessions.expires_at > ? AND users.username = ?
    """, (cookie_digest(), int(time.time()), ACCOUNT_NAME)).fetchone()


def auth_allowed():
    window = int(time.time()) // 60
    with write() as connection:
        connection.execute("DELETE FROM auth_limits WHERE window < ?", (window - 1,))
        row = connection.execute("""
            INSERT INTO auth_limits (ip, window, attempts) VALUES (?, ?, 1)
            ON CONFLICT (ip, window) DO UPDATE SET attempts = attempts + 1
            RETURNING attempts
        """, (request.remote_addr or "", window)).fetchone()
    return row["attempts"] <= 12


def credentials():
    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        return None, None
    return body.get("username"), body.get("password")


def valid_password(password, minimum=0):
    if not isinstance(password, str) or not minimum <= len(password) <= 128:
        return False
    try:
        password.encode("utf-8")
    except UnicodeEncodeError:
        return False
    return True


def new_session(user):
    token = secrets.token_urlsafe(32)
    digest = hashlib.sha256(token.encode()).hexdigest()
    now = int(time.time())
    with write() as connection:
        current = connection.execute(
            "SELECT 1 FROM users WHERE id = ? AND username = ? AND password_hash = ?",
            (user["id"], ACCOUNT_NAME, user["password_hash"]),
        ).fetchone()
        if current is None:
            return error("用户名或密码有误。", 401)
        connection.execute("DELETE FROM sessions WHERE expires_at <= ? OR digest = ?", (now, cookie_digest()))
        connection.execute(
            "INSERT INTO sessions (digest, user_id, expires_at) VALUES (?, ?, ?)",
            (digest, user["id"], now + SESSION_AGE),
        )
    response = jsonify(user={"username": user["username"]})
    response.set_cookie(COOKIE, token, max_age=SESSION_AGE, secure=SECURE,
                        httponly=True, samesite="Strict", path="/")
    return response


@app.get("/api/health")
def health():
    db().execute("SELECT 1 FROM users LIMIT 1")
    return jsonify(ok=True)


def board_status(game, data):
    if game == "pokerogue":
        run_keys = ("sessionData_cozy", *(f"sessionData{slot}_cozy" for slot in range(1, 5)))
        return "active" if any(data.get(key) for key in run_keys) else None
    key = {"2048": "gameState", "mah": "state"}.get(game)
    if key is None or key not in data:
        return None
    try:
        board = json.loads(data[key])
    except (ValueError, RecursionError):
        return None
    if not isinstance(board, dict):
        return None
    if game == "2048":
        return "over" if board.get("over") else "active"
    state = board.get("state")
    stones = board.get("stones")
    if type(state) is int and state in (1, 2) and isinstance(stones, list) and stones:
        return "active"
    return None


@app.get("/api/session")
def session():
    user = current_user()
    if user is None:
        return jsonify(user=None, saves={})
    rows = db().execute(
        "SELECT game, data, updated_at FROM saves WHERE user_id = ?", (user["id"],)
    ).fetchall()
    saves = {}
    for row in rows:
        data = json.loads(row["data"])
        if not data:
            continue
        summary = {"updatedAt": row["updated_at"]}
        board = board_status(row["game"], data)
        if board:
            summary["board"] = board
        saves[row["game"]] = summary
    return jsonify(user={"username": user["username"]}, saves=saves)


@app.post("/api/register")
def registration_closed():
    return error("大厅注册已关闭。", 403)


@app.post("/api/login")
def login():
    if not auth_allowed():
        return error("尝试次数过多，请稍等片刻。", 429)
    username, password = credentials()
    if username != ACCOUNT_NAME or not valid_password(password):
        return error("用户名或密码有误。", 401)
    user = db().execute(
        "SELECT id, username, password_hash FROM users WHERE username = ?", (ACCOUNT_NAME,)
    ).fetchone()
    if not check_password_hash(user["password_hash"] if user else DUMMY_PASSWORD, password) or user is None:
        return error("用户名或密码有误。", 401)
    return new_session(user)


@app.post("/api/logout")
def logout():
    db().execute("DELETE FROM sessions WHERE digest = ?", (cookie_digest(),))
    response = jsonify(ok=True)
    response.delete_cookie(COOKIE, secure=SECURE, httponly=True, samesite="Strict", path="/")
    return response


def save_payload(row, owner):
    if row is None:
        return {"owner": owner, "revision": 0, "data": {}}
    return {"owner": owner, "revision": row["revision"], "data": json.loads(row["data"])}


@app.route("/api/games/<game>/save", methods=["GET", "PATCH"])
def saves(game):
    if game not in GAMES:
        return error("游戏不存在。", 404)
    user = current_user()
    if user is None:
        return error("请登录大厅账号。", 401)
    owner = user["id"]
    query = "SELECT revision, data FROM saves WHERE user_id = ? AND game = ?"
    if request.method in ("GET", "HEAD"):
        return jsonify(save_payload(db().execute(query, (owner, game)).fetchone(), owner))

    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        return error("存档格式有误。", 400)
    revision, changes = body.get("revision"), body.get("changes")
    if type(body.get("owner")) is not int or body["owner"] != owner:
        return error("大厅账号已切换，请重新打开游戏。", 401)
    if (type(revision) is not int or revision < 0
            or not isinstance(changes, dict) or not 1 <= len(changes) <= 80
            or any(not SAVE_KEY.fullmatch(key) or (value is not None and not isinstance(value, str))
                   for key, value in changes.items())):
        return error("存档格式有误。", 400)

    with write() as connection:
        if current_user() is None:
            return error("大厅账号已退出，请重新打开游戏。", 401)
        latest = save_payload(connection.execute(query, (owner, game)).fetchone(), owner)
        if latest["revision"] != revision:
            return jsonify(latest), 409
        data = latest["data"]
        for key, value in changes.items():
            if value is None:
                data.pop(key, None)
            else:
                data[key] = value
        encoded = json.dumps(data, separators=(",", ":"))
        save_limit = MAX_POKEROGUE_SAVE_BYTES if game == "pokerogue" else MAX_SAVE_BYTES
        if len(encoded) > save_limit or len(data) > 128:
            return error("存档超过大小限制。", 413)
        revision += 1
        connection.execute("""
            INSERT INTO saves (user_id, game, revision, data, updated_at) VALUES (?, ?, ?, ?, ?)
            ON CONFLICT (user_id, game) DO UPDATE SET
                revision = excluded.revision, data = excluded.data, updated_at = excluded.updated_at
        """, (owner, game, revision, encoded, int(time.time())))
    return jsonify(revision=revision)


@app.get("/")
def lobby():
    return send_from_directory(PUBLIC, "index.html")


@app.get("/games/<game>/index.html")
def canonical_game(game):
    if game not in GAMES:
        abort(404)
    return redirect("/games/" + game + "/", 308)


@app.get("/games/<game>/")
def play(game):
    if game not in GAMES:
        abort(404)
    return send_from_directory(PUBLIC / "games" / game, "index.html")


@app.get("/games/pokerogue/source.tar.gz")
def pokerogue_source():
    return send_from_directory(
        PUBLIC / "games" / "pokerogue", "source.tar.gz",
        as_attachment=True, download_name="pokerogue-source.tar.gz",
    )


@app.get("/<path:path>")
def static_file(path):
    if any(part.startswith(".") for part in path.split("/")) or path.startswith("api/"):
        abort(404)
    return send_from_directory(PUBLIC, path)


def set_account_password(password):
    if not valid_password(password, minimum=8):
        raise ValueError("密码须为 8 至 128 个字符。")
    password_hash = generate_password_hash(password, method=PASSWORD_METHOD)
    initialize()
    with closing(connect()) as connection:
        connection.execute("BEGIN IMMEDIATE")
        connection.execute("""
            INSERT INTO users (username, password_hash) VALUES (?, ?)
            ON CONFLICT (username) DO UPDATE SET
                username = excluded.username, password_hash = excluded.password_hash
        """, (ACCOUNT_NAME, password_hash))
        connection.execute("DELETE FROM sessions")
        connection.commit()


if __name__ == "__main__":
    if sys.argv[1:] == ["set-password"]:
        password = getpass("大厅账号密码：") if sys.stdin.isatty() else sys.stdin.readline().rstrip("\r\n")
        try:
            set_account_password(password)
        except ValueError as exc:
            raise SystemExit(str(exc)) from None
        print("大厅账号密码已设置。")
    elif len(sys.argv) == 1:
        initialize()
    else:
        raise SystemExit("Usage: python app.py [set-password]")

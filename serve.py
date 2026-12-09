import os

from waitress import serve

from app import MAX_POKEROGUE_SAVE_BYTES, SAVE_REQUEST_OVERHEAD, app, initialize

if __name__ == "__main__":
    initialize()
    proxy = os.environ.get("COZY_TRUSTED_PROXY")
    proxy_options = {"trusted_proxy": proxy, "trusted_proxy_headers": {
        "x-forwarded-for", "x-forwarded-proto",
    }} if proxy else {}
    serve(
        app,
        listen=os.environ.get("COZY_LISTEN", "127.0.0.1:8074"),
        threads=4,
        max_request_header_size=16 * 1024,
        max_request_body_size=MAX_POKEROGUE_SAVE_BYTES + SAVE_REQUEST_OVERHEAD,
        channel_timeout=30,
        **proxy_options,
    )

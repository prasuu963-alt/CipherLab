"""CipherLab — Flask Server-Rendered Application."""

from __future__ import annotations

import json
import os
from flask import Flask, jsonify, redirect, render_template, request, session, url_for

from content_data import (
    ALGORITHMS_MATRIX,
    FARMER_GUIDES,
    QUIZ_QUESTIONS,
    SAFETY_LESSONS,
    TRANSLATIONS,
)
from crypto_engine import (
    compute_avalanche,
    compute_hash,
    cryptanalysis_sweep,
    decode_format,
    diffie_hellman_demo,
    encode_formats,
    generate_rsa_demo,
    hmac_and_signature_demo,
    run_cipher,
)

app = Flask(__name__)
app.secret_key = os.environ.get("FLASK_SECRET_KEY", "cipherlab-dev-session-key")





def get_lang() -> str:
    lang = session.get("lang", "en")
    return lang if lang in ("en", "ne") else "en"


def common_context(active_nav: str = "home", active_lab: str = "dashboard") -> dict:
    lang = get_lang()
    return {
        "lang": lang,
        "t": TRANSLATIONS[lang],
        "active_nav": active_nav,
        "active_lab": active_lab,
    }


@app.route("/set-language/<lang>")
def set_language(lang: str):
    if lang in ("en", "ne"):
        session["lang"] = lang
    next_url = request.args.get("next") or request.referrer or url_for("index")
    return redirect(next_url)


@app.route("/")
def index():
    ctx = common_context(active_nav="home")
    return render_template("index.html", **ctx)


@app.route("/about")
def about():
    ctx = common_context(active_nav="about")
    return render_template("about.html", **ctx)


@app.route("/exhibition")
def exhibition():
    ctx = common_context(active_nav="exhibition")
    sample_text = "Send 50kg Rice Payment"
    encoded = encode_formats(sample_text)
    return render_template(
        "exhibition.html",
        sample_text=sample_text,
        sample_encoded=encoded["base64"],
        **ctx,
    )


@app.route("/lab")
def dashboard():
    ctx = common_context(active_nav="lab", active_lab="dashboard")
    stats = [
        {"label": "Available Tools", "value": "18", "sub": "Interactive modules", "accent": "text-dark-primary"},
        {"label": "Cipher Algorithms", "value": "12", "sub": "Classical & modern", "accent": "text-dark-secondary"},
        {"label": "Hash Functions", "value": "5", "sub": "SHA-2, SHA-3 & legacy", "accent": "text-dark-on-surface"},
        {"label": "Guided Experiments", "value": "24", "sub": "Step-by-step walkthroughs", "accent": "text-dark-tertiary"},
    ]
    return render_template("dashboard.html", stats=stats, **ctx)


@app.route("/lab/classical", methods=["GET", "POST"])
def classical():
    algo = request.values.get("algo", "caesar")
    if algo not in ("caesar", "vigenere", "affine", "atbash", "rail_fence", "playfair"):
        algo = "caesar"
    mode = request.values.get("mode", "encrypt")
    text = request.values.get("text", "Hello CipherLab! Security for everyone.")
    default_keys = {"caesar": "3", "vigenere": "CIPHER", "affine": "5,8", "atbash": "Mirror", "rail_fence": "3", "playfair": "CIPHERLAB"}
    key = request.values.get("key", default_keys.get(algo, "3"))
    result = run_cipher(algo, text, key, mode)
    ctx = common_context(active_nav="lab", active_lab=algo)
    return render_template(
        "cryptography/classical.html",
        algo=algo,
        mode=mode,
        text=text,
        key=key,
        result=result,
        **ctx,
    )


@app.route("/lab/modern", methods=["GET", "POST"])
def modern():
    algo = request.values.get("algo", "aes")
    mode = request.values.get("mode", "encrypt")
    text = request.values.get("text", "Transfer NPR 15,000 to Cooperative Account")
    key = request.values.get("key", "CipherLab2026Key")
    result = run_cipher("aes", text, key, mode)
    ctx = common_context(active_nav="lab", active_lab=algo)
    return render_template(
        "cryptography/modern.html",
        algo=algo,
        mode=mode,
        text=text,
        key=key,
        result=result,
        **ctx,
    )


@app.route("/lab/hashing", methods=["GET", "POST"])
def hashing():
    algo = request.values.get("algo", "SHA-256")
    text = request.values.get("text", "CipherLab 2026")
    expected = request.values.get("expected", "")
    ava_a = request.values.get("ava_a", "CipherLab")
    ava_b = request.values.get("ava_b", "cipherLab")
    hash_result = compute_hash(algo, text)
    avalanche_result = compute_avalanche(ava_a, ava_b)
    compare_match = ""
    if expected.strip():
        compare_match = (
            "match"
            if expected.strip().lower() == hash_result["digest"].lower()
            else "mismatch"
        )
    ctx = common_context(active_nav="lab", active_lab="hashing")
    return render_template(
        "cryptography/hashing.html",
        algo=algo,
        text=text,
        expected=expected,
        ava_a=ava_a,
        ava_b=ava_b,
        hash_result=hash_result,
        avalanche_result=avalanche_result,
        compare_match=compare_match,
        **ctx,
    )


@app.route("/lab/encoding", methods=["GET", "POST"])
def encoding():
    text = request.values.get("text", "CipherLab Security")
    decode_input = request.values.get("decode_input", "")
    decode_fmt = request.values.get("decode_fmt", "base64")
    encoded = encode_formats(text)
    decoded = decode_format(decode_input, decode_fmt) if decode_input.strip() else None
    ctx = common_context(active_nav="lab", active_lab="encoding")
    return render_template(
        "cryptography/encoding.html",
        text=text,
        encoded=encoded,
        decode_input=decode_input,
        decode_fmt=decode_fmt,
        decoded=decoded,
        **ctx,
    )


@app.route("/lab/cryptanalysis", methods=["GET", "POST"])
def cryptanalysis():
    text = request.values.get("text", "KHOOR FLSKHUODE! VHFXULWB IRU HYHUBRQH.")
    analysis = cryptanalysis_sweep(text)
    ctx = common_context(active_nav="lab", active_lab="cryptanalysis")
    return render_template(
        "cryptography/cryptanalysis.html",
        text=text,
        analysis=analysis,
        **ctx,
    )


@app.route("/lab/key-generator", methods=["GET", "POST"])
def key_generator():
    bits = int(request.values.get("bits", "2048") or "2048")
    rsa_math = generate_rsa_demo(bits)
    ctx = common_context(active_nav="lab", active_lab="rsa_keys")
    return render_template(
        "cryptography/key_generator.html",
        bits=bits,
        rsa_math=rsa_math,
        **ctx,
    )


@app.route("/lab/signatures", methods=["GET", "POST"])
def signatures():
    message = request.values.get("message", "Approved Cooperative Grant #402: NPR 50,000")
    key = request.values.get("key", "CooperativeRootKey2026")
    verify_sig = request.values.get("verify_sig", "")
    sig_data = hmac_and_signature_demo(message, key, verify_sig)
    ctx = common_context(active_nav="lab", active_lab="signatures")
    return render_template(
        "cryptography/signatures.html",
        message=message,
        key=key,
        verify_sig=verify_sig,
        sig_data=sig_data,
        **ctx,
    )


@app.route("/lab/key-exchange", methods=["GET", "POST"])
def key_exchange():
    p = int(request.values.get("p", "23") or "23")
    g = int(request.values.get("g", "5") or "5")
    a = int(request.values.get("a", "6") or "6")
    b = int(request.values.get("b", "15") or "15")
    dh = diffie_hellman_demo(p, g, a, b)
    ctx = common_context(active_nav="lab", active_lab="key_exchange")
    return render_template("cryptography/key_exchange.html", dh=dh, **ctx)


@app.route("/lab/comparison")
def comparison():
    category = request.args.get("category", "all")
    rows = [
        r for r in ALGORITHMS_MATRIX
        if category == "all" or r["category"].lower() == category.lower()
    ]
    ctx = common_context(active_nav="lab", active_lab="comparison")
    return render_template(
        "cryptography/comparison.html",
        rows=rows,
        category=category,
        **ctx,
    )


@app.route("/safety")
def safety_home():
    ctx = common_context(active_nav="safety")
    return render_template("safety/index.html", lessons=SAFETY_LESSONS, **ctx)


@app.route("/safety/farmers")
def safety_farmers():
    ctx = common_context(active_nav="safety")
    return render_template("safety/farmers.html", guides=FARMER_GUIDES, **ctx)


@app.route("/safety/lessons")
@app.route("/safety/lessons/<slug>")
def safety_lessons(slug: str = "otp"):
    lesson = next((item for item in SAFETY_LESSONS if item["slug"] == slug), SAFETY_LESSONS[1])
    ctx = common_context(active_nav="safety")
    steps_data = lesson["steps_ne"] if ctx["lang"] == "ne" else lesson["steps_en"]
    return render_template(
        "safety/lessons.html",
        lesson=lesson,
        all_lessons=SAFETY_LESSONS,
        steps_json=json.dumps(steps_data, ensure_ascii=False),
        **ctx,
    )


@app.route("/safety/quiz")
def safety_quiz():
    ctx = common_context(active_nav="safety")
    lang = ctx["lang"]
    quiz_items = [
        {
            "q": item["q_ne"] if lang == "ne" else item["q_en"],
            "opts": item["opts_ne"] if lang == "ne" else item["opts_en"],
            "correct": item["correct"],
            "explain": item["explain_ne"] if lang == "ne" else item["explain_en"],
        }
        for item in QUIZ_QUESTIONS
    ]
    return render_template(
        "safety/quiz.html",
        questions=QUIZ_QUESTIONS,
        questions_json=json.dumps(quiz_items, ensure_ascii=False),
        **ctx,
    )


@app.route("/api/crypto", methods=["POST"])
def api_crypto():
    data = request.get_json(silent=True) or {}
    action = data.get("action")
    if action == "cipher":
        return jsonify(run_cipher(data.get("algo", "caesar"), data.get("text", ""), data.get("key", "3"), data.get("mode", "encrypt")))
    if action == "hash":
        return jsonify(compute_hash(data.get("algo", "SHA-256"), data.get("text", "")))
    if action == "avalanche":
        return jsonify(compute_avalanche(data.get("text_a", ""), data.get("text_b", "")))
    if action == "encode":
        return jsonify(encode_formats(data.get("text", "")))
    if action == "cryptanalysis":
        return jsonify(cryptanalysis_sweep(data.get("text", "")))
    return jsonify({"error": "Unsupported action"}), 400


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "3000"))
    app.run(host="0.0.0.0", port=port, debug=False)

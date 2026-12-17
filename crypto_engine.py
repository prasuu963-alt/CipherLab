"""Pure-Python cryptographic engine for CipherLab.

Supports classical ciphers, modern symmetric/asymmetric simulations,
hashing and avalanche analysis, encoding/decoding, and cryptanalysis.
Can be imported by Flask (app.py) or invoked via CLI for JSON output.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import math
import secrets
import sys
from typing import Any


ENGLISH_FREQ = {
    "A": 8.17, "B": 1.49, "C": 2.78, "D": 4.25, "E": 12.70, "F": 2.23,
    "G": 2.02, "H": 6.09, "I": 6.97, "J": 0.15, "K": 0.77, "L": 4.03,
    "M": 2.41, "N": 6.75, "O": 7.51, "P": 1.93, "Q": 0.10, "R": 5.99,
    "S": 6.33, "T": 9.06, "U": 2.76, "V": 0.98, "W": 2.36, "X": 0.15,
    "Y": 1.97, "Z": 0.07,
}


def caesar_cipher(text: str, key: str, mode: str = "encrypt") -> dict[str, Any]:
    try:
        shift = int(str(key).strip() or "3")
    except ValueError:
        shift = 3
    shift_norm = ((-shift if mode == "decrypt" else shift) % 26 + 26) % 26
    out_chars = []
    trace = []
    for ch in text:
        if ch.isalpha():
            base = 65 if ch.isupper() else 97
            idx = ord(ch) - base
            new_idx = (idx + shift_norm) % 26
            new_ch = chr(base + new_idx)
            out_chars.append(new_ch)
            if len(trace) < 6:
                op_sym = "-" if mode == "decrypt" else "+"
                trace.append(
                    f"'{ch}' (index {idx}) {op_sym} {abs(shift)} = '{new_ch}' (index {new_idx})"
                )
        else:
            out_chars.append(ch)
    result = "".join(out_chars)
    return {
        "output": result,
        "key_used": f"Shift {'-' if mode == 'decrypt' else '+'}{abs(shift)}",
        "summary": (
            f"Each alphabetic letter shifts {'backward' if mode == 'decrypt' else 'forward'} "
            f"by {abs(shift)} positions in the 26-letter alphabet while spaces and punctuation remain unchanged."
        ),
        "trace": trace or ["No alphabetic letters found to shift."],
    }


def vigenere_cipher(text: str, key: str, mode: str = "encrypt") -> dict[str, Any]:
    clean_key = "".join(c for c in (key or "CIPHER") if c.isalpha()).upper() or "CIPHER"
    out_chars = []
    trace = []
    ki = 0
    for ch in text:
        if ch.isalpha():
            base = 65 if ch.isupper() else 97
            k_ch = clean_key[ki % len(clean_key)]
            k_shift = ord(k_ch) - 65
            shift = (26 - k_shift) if mode == "decrypt" else k_shift
            idx = ord(ch) - base
            new_idx = (idx + shift) % 26
            new_ch = chr(base + new_idx)
            out_chars.append(new_ch)
            if len(trace) < 6:
                op_sym = "-" if mode == "decrypt" else "+"
                trace.append(f"'{ch}' {op_sym} '{k_ch}'({k_shift}) = '{new_ch}'")
            ki += 1
        else:
            out_chars.append(ch)
    return {
        "output": "".join(out_chars),
        "key_used": clean_key,
        "summary": f"Repeating keyword '{clean_key}' sets a polyalphabetic shift for each letter.",
        "trace": trace or ["No alphabetic letters found."],
    }


def affine_cipher(text: str, key: str, mode: str = "encrypt") -> dict[str, Any]:
    parts = [p.strip() for p in (key or "5,8").replace(" ", ",").split(",") if p.strip()]
    try:
        a = int(parts[0]) if len(parts) >= 1 else 5
        b = int(parts[1]) if len(parts) >= 2 else 8
    except ValueError:
        a, b = 5, 8
    if math.gcd(a, 26) != 1:
        a = 5
    a_inv = pow(a, -1, 26)
    out_chars = []
    trace = []
    for ch in text:
        if ch.isalpha():
            base = 65 if ch.isupper() else 97
            x = ord(ch) - base
            if mode == "decrypt":
                new_idx = (a_inv * (x - b)) % 26
            else:
                new_idx = (a * x + b) % 26
            new_ch = chr(base + new_idx)
            out_chars.append(new_ch)
            if len(trace) < 6:
                if mode == "decrypt":
                    trace.append(f"'{ch}' ({x}): {a_inv}*({x}-{b}) mod 26 = {new_idx} ('{new_ch}')")
                else:
                    trace.append(f"'{ch}' ({x}): ({a}*{x}+{b}) mod 26 = {new_idx} ('{new_ch}')")
        else:
            out_chars.append(ch)
    return {
        "output": "".join(out_chars),
        "key_used": f"a={a}, b={b}",
        "summary": f"Linear modular transformation E(x) = ({a}x + {b}) mod 26 with inverse a⁻¹ = {a_inv}.",
        "trace": trace or ["No alphabetic letters found."],
    }


def atbash_cipher(text: str, _key: str = "", _mode: str = "encrypt") -> dict[str, Any]:
    out_chars = []
    trace = []
    for ch in text:
        if ch.isalpha():
            base = 65 if ch.isupper() else 97
            idx = ord(ch) - base
            new_idx = 25 - idx
            new_ch = chr(base + new_idx)
            out_chars.append(new_ch)
            if len(trace) < 6:
                trace.append(f"'{ch}' (index {idx}) ↔ '{new_ch}' (index {new_idx})")
        else:
            out_chars.append(ch)
    return {
        "output": "".join(out_chars),
        "key_used": "Mirror A↔Z",
        "summary": "Every letter maps symmetrically to its reverse position in the alphabet (A↔Z, B↔Y).",
        "trace": trace or ["No alphabetic letters found."],
    }


def rail_fence_cipher(text: str, key: str, mode: str = "encrypt") -> dict[str, Any]:
    try:
        rails = max(2, min(10, int(str(key).strip() or "3")))
    except ValueError:
        rails = 3
    if not text:
        return {
            "output": "",
            "key_used": f"{rails} rails",
            "summary": f"Zig-zag transposition across {rails} horizontal rails.",
            "trace": ["Empty input."],
        }

    pattern: list[int] = []
    rail, step = 0, 1
    for _ in text:
        pattern.append(rail)
        if rail == 0:
            step = 1
        elif rail == rails - 1:
            step = -1
        rail += step

    if mode == "encrypt":
        rows = [[] for _ in range(rails)]
        for ch, r in zip(text, pattern):
            rows[r].append(ch)
        result = "".join("".join(r) for r in rows)
        trace = [f"Rail {i + 1}: {''.join(rows[i]) or '∅'}" for i in range(rails)]
    else:
        counts = [pattern.count(r) for r in range(rails)]
        rows_chars: list[list[str]] = []
        pos = 0
        for c in counts:
            rows_chars.append(list(text[pos : pos + c]))
            pos += c
        indices = [0] * rails
        out = []
        for r in pattern:
            out.append(rows_chars[r][indices[r]])
            indices[r] += 1
        result = "".join(out)
        trace = [f"Reconstructed {len(result)} characters across {rails} rails."]

    return {
        "output": result,
        "key_used": f"{rails} rails",
        "summary": f"Transposition arranges characters in a zig-zag across {rails} rails and reads row by row.",
        "trace": trace,
    }


def _playfair_square(key: str) -> tuple[list[list[str]], dict[str, tuple[int, int]]]:
    cleaned = "".join(c for c in (key or "CIPHERLAB").upper().replace("J", "I") if "A" <= c <= "Z")
    seen = []
    for ch in cleaned + "ABCDEFGHIKLMNOPQRSTUVWXYZ":
        if ch not in seen:
            seen.append(ch)
    grid = [seen[i * 5 : (i + 1) * 5] for i in range(5)]
    pos = {grid[r][c]: (r, c) for r in range(5) for c in range(5)}
    return grid, pos


def playfair_cipher(text: str, key: str, mode: str = "encrypt") -> dict[str, Any]:
    grid, pos = _playfair_square(key)
    letters = [c for c in text.upper().replace("J", "I") if "A" <= c <= "Z"]
    if mode == "encrypt":
        pairs = []
        i = 0
        while i < len(letters):
            a = letters[i]
            if i + 1 < len(letters) and letters[i + 1] != a:
                b = letters[i + 1]
                i += 2
            else:
                b = "X" if a != "X" else "Q"
                i += 1
            pairs.append((a, b))
        delta = 1
    else:
        if len(letters) % 2 == 1:
            letters.append("X")
        pairs = [(letters[i], letters[i + 1]) for i in range(0, len(letters), 2)]
        delta = -1

    out_pairs = []
    trace = []
    for a, b in pairs:
        ra, ca = pos[a]
        rb, cb = pos[b]
        if ra == rb:
            na = grid[ra][(ca + delta) % 5]
            nb = grid[rb][(cb + delta) % 5]
            rule = "same row"
        elif ca == cb:
            na = grid[(ra + delta) % 5][ca]
            nb = grid[(rb + delta) % 5][cb]
            rule = "same column"
        else:
            na = grid[ra][cb]
            nb = grid[rb][ca]
            rule = "rectangle"
        out_pairs.append(na + nb)
        if len(trace) < 5:
            trace.append(f"'{a}{b}' ({rule}) → '{na}{nb}'")

    return {
        "output": " ".join(out_pairs),
        "key_used": (key or "CIPHERLAB").upper(),
        "summary": "Digraph substitution using a 5×5 Playfair key matrix (I/J combined).",
        "trace": trace or ["Enter alphabetic characters for Playfair digraphs."],
    }


def aes_stream_sim(text: str, key: str, mode: str = "encrypt") -> dict[str, Any]:
    passphrase = (key or "CipherLabSecretKey").encode("utf-8")
    if mode == "encrypt":
        iv = secrets.token_bytes(12)
        pt = text.encode("utf-8")
        key_bytes = hashlib.sha256(passphrase).digest()
        keystream = bytearray()
        counter = 0
        while len(keystream) < len(pt):
            block = hashlib.sha256(key_bytes + iv + counter.to_bytes(4, "big")).digest()
            keystream.extend(block)
            counter += 1
        ct = bytes(p ^ k for p, k in zip(pt, keystream[: len(pt)]))
        tag = hmac.new(key_bytes, iv + ct, hashlib.sha256).digest()[:16]
        token = base64.b64encode(iv + ct + tag).decode("ascii")
        return {
            "output": token,
            "key_used": "256-bit derived key",
            "summary": "Authenticated 256-bit encryption combines unique 96-bit IV, keystream blocks, and an authentication tag.",
            "trace": [
                f"IV (96-bit): {iv.hex()}",
                f"Ciphertext ({len(ct)} bytes): {ct.hex()[:40]}...",
                f"Auth Tag (128-bit): {tag.hex()}",
            ],
        }
    else:
        try:
            raw = base64.b64decode(text.strip())
            if len(raw) < 28:
                raise ValueError("Payload too short")
            iv, ct, tag = raw[:12], raw[12:-16], raw[-16:]
            key_bytes = hashlib.sha256(passphrase).digest()
            expected_tag = hmac.new(key_bytes, iv + ct, hashlib.sha256).digest()[:16]
            if not hmac.compare_digest(tag, expected_tag):
                return {
                    "output": "Decryption failed: Invalid key or tampered ciphertext.",
                    "key_used": "256-bit derived key",
                    "summary": "Authentication tag mismatch — AES-GCM rejects modified data or wrong keys.",
                    "trace": ["Tag verification failed."],
                }
            keystream = bytearray()
            counter = 0
            while len(keystream) < len(ct):
                block = hashlib.sha256(key_bytes + iv + counter.to_bytes(4, "big")).digest()
                keystream.extend(block)
                counter += 1
            pt = bytes(c ^ k for c, k in zip(ct, keystream[: len(ct)])).decode("utf-8")
            return {
                "output": pt,
                "key_used": "256-bit derived key",
                "summary": "Authentication tag verified before decrypting ciphertext back to plaintext.",
                "trace": [f"IV verified: {iv.hex()}", "Auth Tag: Valid", f"Recovered {len(pt)} chars"],
            }
        except Exception:
            return {
                "output": "Enter a valid Base64 encrypted payload produced by Encrypt mode.",
                "key_used": "256-bit derived key",
                "summary": "Authenticated decryption expects Base64(IV || Ciphertext || Tag).",
                "trace": ["Invalid ciphertext format."],
            }


def run_cipher(algo: str, text: str, key: str, mode: str = "encrypt") -> dict[str, Any]:
    dispatch = {
        "caesar": caesar_cipher,
        "vigenere": vigenere_cipher,
        "affine": affine_cipher,
        "atbash": atbash_cipher,
        "rail_fence": rail_fence_cipher,
        "playfair": playfair_cipher,
        "aes": aes_stream_sim,
    }
    fn = dispatch.get(algo, caesar_cipher)
    res = fn(text, key, mode)
    res["algorithm"] = algo
    res["mode"] = mode
    res["char_count"] = len(text)
    return res


def compute_hash(algo: str, text: str) -> dict[str, Any]:
    data = text.encode("utf-8")
    algo_upper = (algo or "SHA-256").upper()
    mapping = {
        "SHA-256": (hashlib.sha256, 256, False),
        "SHA-512": (hashlib.sha512, 512, False),
        "SHA-3": (hashlib.sha3_256, 256, False),
        "MD5": (hashlib.md5, 128, True),
        "SHA-1": (hashlib.sha1, 160, True),
    }
    fn, bits, is_legacy = mapping.get(algo_upper, mapping["SHA-256"])
    digest = fn(data).hexdigest()
    return {
        "algorithm": algo_upper,
        "bits": bits,
        "is_legacy": is_legacy,
        "digest": digest,
    }


def compute_avalanche(text_a: str, text_b: str) -> dict[str, Any]:
    hash_a = hashlib.sha256(text_a.encode("utf-8")).hexdigest()
    hash_b = hashlib.sha256(text_b.encode("utf-8")).hexdigest()
    int_a = int(hash_a, 16)
    int_b = int(hash_b, 16)
    diff_bits = (int_a ^ int_b).bit_count()
    pct = round((diff_bits / 256) * 100, 1)
    return {
        "hash_a": hash_a,
        "hash_b": hash_b,
        "diff_bits": diff_bits,
        "total_bits": 256,
        "percentage": pct,
    }


def encode_formats(text: str) -> dict[str, str]:
    raw = text.encode("utf-8")
    return {
        "base64": base64.b64encode(raw).decode("ascii"),
        "hex": " ".join(f"{b:02x}" for b in raw),
        "binary": " ".join(f"{b:08b}" for b in raw),
    }


def decode_format(payload: str, fmt: str) -> dict[str, Any]:
    try:
        if fmt == "base64":
            decoded = base64.b64decode(payload.strip()).decode("utf-8")
        elif fmt == "hex":
            cleaned = payload.replace(" ", "").strip()
            decoded = bytes.fromhex(cleaned).decode("utf-8")
        elif fmt == "binary":
            bits = payload.strip().split()
            decoded = bytes(int(b, 2) for b in bits).decode("utf-8")
        else:
            decoded = payload
        return {"ok": True, "decoded": decoded}
    except Exception as exc:
        return {"ok": False, "decoded": f"Unable to decode {fmt}: {exc}"}


def cryptanalysis_sweep(ciphertext: str) -> dict[str, Any]:
    upper = ciphertext.upper()
    counts: dict[str, int] = {}
    total = 0
    for ch in upper:
        if "A" <= ch <= "Z":
            counts[ch] = counts.get(ch, 0) + 1
            total += 1

    sorted_freq = sorted(counts.items(), key=lambda kv: (-kv[1], kv[0]))[:8]
    frequencies = [
        {
            "letter": ch,
            "count": cnt,
            "pct": round((cnt / (total or 1)) * 100),
        }
        for ch, cnt in sorted_freq
    ]

    candidates = []
    for shift in range(1, 26):
        decoded_chars = []
        letter_counts: dict[str, int] = {}
        for ch in upper:
            if "A" <= ch <= "Z":
                d = chr(((ord(ch) - 65 - shift) % 26) + 65)
                decoded_chars.append(d)
                letter_counts[d] = letter_counts.get(d, 0) + 1
            else:
                decoded_chars.append(ch)
        chi = 0.0
        for ch, expected_pct in ENGLISH_FREQ.items():
            expected = (expected_pct / 100.0) * (total or 1)
            observed = letter_counts.get(ch, 0)
            chi += ((observed - expected) ** 2) / (expected or 1.0)
        candidates.append(
            {
                "shift": shift,
                "plaintext": "".join(decoded_chars),
                "score": round(chi, 2),
                "is_best": False,
            }
        )

    candidates.sort(key=lambda item: item["score"])
    if candidates:
        candidates[0]["is_best"] = True

    return {
        "total_letters": total,
        "frequencies": frequencies,
        "candidates": candidates[:8],
    }


def _is_probable_prime(n: int, k: int = 8) -> bool:
    if n < 2:
        return False
    for p in (2, 3, 5, 7, 11, 13, 17, 19, 23, 29):
        if n % p == 0:
            return n == p
    d = n - 1
    s = 0
    while d % 2 == 0:
        d //= 2
        s += 1
    for _ in range(k):
        a = secrets.randbelow(n - 3) + 2
        x = pow(a, d, n)
        if x in (1, n - 1):
            continue
        for _ in range(s - 1):
            x = pow(x, 2, n)
            if x == n - 1:
                break
        else:
            return False
    return True


def _gen_prime(bits: int) -> int:
    while True:
        cand = secrets.randbits(bits) | (1 << (bits - 1)) | 1
        if _is_probable_prime(cand):
            return cand


def generate_rsa_demo(bits: int = 2048) -> dict[str, Any]:
    # Educational math parameters using compact primes for clear inspection,
    # while browser WebCrypto generates full PKCS#8/SPKI PEM keys up to 4096-bit.
    prime_bits = 32 if bits >= 2048 else 24
    e = 65537
    while True:
        p = _gen_prime(prime_bits)
        q = _gen_prime(prime_bits)
        if p == q:
            continue
        phi = (p - 1) * (q - 1)
        if math.gcd(e, phi) == 1:
            break
    n = p * q
    d = pow(e, -1, phi)
    return {
        "bits": bits,
        "p": str(p),
        "q": str(q),
        "n": str(n),
        "e": e,
        "d": str(d),
    }


def diffie_hellman_demo(p: int = 23, g: int = 5, alice_priv: int = 6, bob_priv: int = 15) -> dict[str, Any]:
    p = max(5, p)
    g = max(2, min(g, p - 1))
    a = max(1, alice_priv)
    b = max(1, bob_priv)
    alice_pub = pow(g, a, p)
    bob_pub = pow(g, b, p)
    shared_a = pow(bob_pub, a, p)
    shared_b = pow(alice_pub, b, p)
    return {
        "p": p,
        "g": g,
        "alice_priv": a,
        "bob_priv": b,
        "alice_pub": alice_pub,
        "bob_pub": bob_pub,
        "shared_secret": shared_a,
        "match": shared_a == shared_b,
    }


def hmac_and_signature_demo(message: str, secret_key: str, signature_to_verify: str = "") -> dict[str, Any]:
    key_bytes = (secret_key or "CipherLabSigningKey").encode("utf-8")
    msg_bytes = (message or "").encode("utf-8")
    mac = hmac.new(key_bytes, msg_bytes, hashlib.sha256).hexdigest()
    verified = None
    if signature_to_verify.strip():
        verified = hmac.compare_digest(mac, signature_to_verify.strip().lower())
    return {
        "message": message,
        "signature": mac,
        "verified": verified,
    }


if __name__ == "__main__":
    # CLI bridge so preview adapters can execute Python crypto logic directly
    raw_in = sys.stdin.read()
    payload = json.loads(raw_in) if raw_in.strip() else {}
    action = payload.get("action")
    if action == "cipher":
        print(json.dumps(run_cipher(payload.get("algo", "caesar"), payload.get("text", ""), payload.get("key", "3"), payload.get("mode", "encrypt"))))
    elif action == "hash":
        print(json.dumps(compute_hash(payload.get("algo", "SHA-256"), payload.get("text", ""))))
    elif action == "avalanche":
        print(json.dumps(compute_avalanche(payload.get("text_a", ""), payload.get("text_b", ""))))
    elif action == "encode":
        print(json.dumps(encode_formats(payload.get("text", ""))))
    elif action == "decode":
        print(json.dumps(decode_format(payload.get("payload", ""), payload.get("fmt", "base64"))))
    elif action == "cryptanalysis":
        print(json.dumps(cryptanalysis_sweep(payload.get("text", ""))))
    elif action == "rsa":
        print(json.dumps(generate_rsa_demo(int(payload.get("bits", 2048)))))
    elif action == "dh":
        print(json.dumps(diffie_hellman_demo(
            int(payload.get("p", 23)),
            int(payload.get("g", 5)),
            int(payload.get("a", 6)),
            int(payload.get("b", 15)),
        )))
    elif action == "sign":
        print(json.dumps(hmac_and_signature_demo(
            payload.get("message", ""),
            payload.get("key", "CipherLabSigningKey"),
            payload.get("signature", ""),
        )))

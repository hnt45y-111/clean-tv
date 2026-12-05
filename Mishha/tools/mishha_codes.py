#!/usr/bin/env python3
"""Activation codes for Mishha Pro (same algorithm as core/License.kt).

Usage:  MISHHA_CODE_SECRET=... python3 tools/mishha_codes.py year 10 [first_serial]
        plan = month | year | lifetime ; codes must be redeemed within 60 days (not lifetime).
The secret is read from the environment or from ../signing.properties; it is never stored in git.
"""
import datetime, hashlib, hmac, os, sys

ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"
EPOCH = datetime.date(2026, 1, 1)
PLANS = {"month": "M", "year": "Y", "lifetime": "L"}

def enc(v, n):
    return "".join(ALPHABET[(v >> (5 * (n - 1 - i))) & 31] for i in range(n))

def sign(p, day, serial, secret):
    h = hmac.new(secret.encode(), f"{p}|{day}|{serial}".encode(), hashlib.sha256).digest()
    v = (h[0] << 17) | (h[1] << 9) | (h[2] << 1) | (h[3] >> 7)
    return enc(v, 5)

def make(plan, day, serial, secret):
    p = PLANS[plan]
    return f"MSH-{p}{enc(day, 3)}-{enc(serial, 5)}-{sign(p, day, serial, secret)}"

def secret():
    s = os.environ.get("MISHHA_CODE_SECRET")
    if not s:
        f = os.path.join(os.path.dirname(__file__), "..", "signing.properties")
        if os.path.exists(f):
            for line in open(f):
                if line.startswith("MISHHA_CODE_SECRET="):
                    s = line.split("=", 1)[1].strip()
    if not s:
        sys.exit("MISHHA_CODE_SECRET is not set")
    return s

if __name__ == "__main__":
    if len(sys.argv) < 3 or sys.argv[1] not in PLANS:
        sys.exit(__doc__)
    plan, count = sys.argv[1], int(sys.argv[2])
    first = int(sys.argv[3]) if len(sys.argv) > 3 else int.from_bytes(os.urandom(3), "big") % 30000000
    day = (datetime.date.today() - EPOCH).days
    s = secret()
    for i in range(count):
        print(make(plan, day, (first + i) % (1 << 25), s))

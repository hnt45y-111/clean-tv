# Turns the raw output of `am instrument -r` into one line per test.
import re, sys
name, stack, on, ended = None, [], False, False
for l in open(sys.argv[1], encoding="utf-8", errors="replace"):
    l = l.rstrip("\r\n")
    if m := re.match(r"INSTRUMENTATION_STATUS: (\w+)=(.*)", l):
        on = m[1] == "stack"
        if m[1] == "test": name = m[2]
        if on: stack = [m[2]]
    elif m := re.match(r"INSTRUMENTATION_STATUS_CODE: (-?\d+)", l):
        on = False
        if m[1] == "0": print("ok  ", name)
        elif m[1] in ("-1", "-2"): print("FAIL", name, "|", stack[0][:400], "|", next((s.strip() for s in stack if "com.familya.e2e" in s and "Hand.kt" not in s), ""))
        elif m[1] != "1": print("skip", name)
    elif on: stack.append(l)
    elif l.startswith("INSTRUMENTATION_CODE"): ended = True
    elif "INSTRUMENTATION_FAILED" in l or "shortMsg" in l or "longMsg" in l or l.startswith("INSTRUMENTATION_ABORTED"): print("FAIL", l[:300])
if not ended: print("FAIL the run did not end; last test:", name)

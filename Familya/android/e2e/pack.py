# Prints the pictures (small) and what was on the screen at a failure as text, so that they can be read out of the job's log.
import base64, io, pathlib, sys, tarfile
from PIL import Image
out = pathlib.Path(sys.argv[1])
box = io.BytesIO()
with tarfile.open(fileobj=box, mode="w:xz") as tar:
    def put(name, data):
        info = tarfile.TarInfo(name)
        info.size = len(data)
        tar.addfile(info, io.BytesIO(data))
    for f in sorted((out / "shots").glob("*.png")):
        try: image = Image.open(f).convert("RGB")
        except Exception as e: print("no picture", f.name, e); continue
        b = io.BytesIO()
        image.save(b, "WEBP", quality=82)
        put(f"shots/{f.stem}.webp", b.getvalue())
    for f in sorted((out / "dumps").glob("**/*.xml")): put(f"dumps/{f.name}", f.read_bytes())
text = base64.b64encode(box.getvalue()).decode()
print("::group::pictures")
print("PACK-BEGIN")
for i in range(0, len(text), 2000): print("PACK:" + text[i:i + 2000])
print("PACK-END")
print("::endgroup::")

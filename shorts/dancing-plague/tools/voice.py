"""Make a narration from a script file: Kokoro TTS line by line, word timings, and a cue sheet for the shots.

usage: python3 -I tools/voice.py SCRIPT.md OUT_PREFIX [voice] [speed] [gap_s]
  reads the lines under '## Lines' (or '## Script', minus [TAGS]); writes OUT_PREFIX.wav, OUT_PREFIX_words.json.
Word times: each line's start/end is exact (recreated from the TTS clips); inside a line, words are spread over the
phrases between detected pauses by letter count (about +-0.1 s).
"""
import re, sys, json, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

src, out = sys.argv[1], sys.argv[2]
voice = sys.argv[3] if len(sys.argv) > 3 else "am_michael"
speed = float(sys.argv[4]) if len(sys.argv) > 4 else 1.2
gap = float(sys.argv[5]) if len(sys.argv) > 5 else 0.45
k = Kokoro("/home/user/tts-models/kokoro-v1.0.onnx", "/home/user/tts-models/voices-v1.0.bin")
text = open(src, encoding="utf-8").read()
body = re.split(r"^## (?:Lines|Script)\s*$", text, flags=re.M)[1].split("\n## ")[0]
lines = [re.sub(r"\[[A-Z0-9 ]+\]\s*", "", l).strip() for l in body.strip().splitlines() if l.strip()]

def trim(a, sr, thr=0.01):
    idx = np.where(np.abs(a) > thr)[0]
    return a[max(0, idx[0] - int(.03 * sr)): idx[-1] + int(.06 * sr)]

clips, pos, sr = [], 0, 24000
for l in lines:
    a, sr = k.create(l, voice=voice, speed=speed, lang="en-us"); a = trim(a, sr)
    clips.append((pos, a)); pos += len(a) + int(gap * sr)
total = pos - int(gap * sr)
wav = np.zeros(total, dtype=np.float32)
for p, a in clips: wav[p:p + len(a)] = a
sf.write(out + ".wav", wav, sr)

words = []
for li, (l, (p, a)) in enumerate(zip(lines, clips)):
    n = int(.02 * sr); env = np.convolve(np.abs(a), np.ones(n) / n, "same"); quiet = env < 0.012
    gaps, i = [], 0
    while i < len(quiet):
        if quiet[i]:
            j = i
            while j < len(quiet) and quiet[j]: j += 1
            if j - i > .09 * sr and i > .05 * sr and j < len(a) - .05 * sr: gaps.append((i, j))
            i = j
        else: i += 1
    ws = l.split()
    breaks = [n for n, w in enumerate(ws[:-1]) if re.search(r"[,.:;?!]$", w)]
    # pair pauses with punctuation breaks in order: best monotonic matching of each pause's position in the line
    # to each break's expected position (letter-count share), skipping pauses or breaks that don't fit
    cum = np.cumsum([len(w) + 1.5 for w in ws]); cum = cum / cum[-1]
    gp = [((g0 + g1) / 2) / len(a) for g0, g1 in gaps]
    nb, ng = len(breaks), len(gp)
    best = [[(0.0, [])] * (ng + 1) for _ in range(nb + 1)]
    for bi in range(nb + 1):
        for gi in range(ng + 1):
            if bi == 0 or gi == 0: best[bi][gi] = (0.0, []); continue
            cands = [best[bi - 1][gi], best[bi][gi - 1]]
            err = abs(cum[breaks[bi - 1]] - gp[gi - 1])
            if err < 0.1: s, m = best[bi - 1][gi - 1]; cands.append((s + 1 - err * 9, m + [(breaks[bi - 1], gaps[gi - 1])]))
            best[bi][gi] = max(cands, key=lambda c: c[0])
    pairs = best[nb][ng][1]
    cut, use = [c for c, _ in pairs], [g for _, g in pairs]
    bounds = [(0, None)] + [(c + 1, g) for c, g in zip(cut, use)]
    for bi, (w0, g) in enumerate(bounds):
        w1 = bounds[bi + 1][0] if bi + 1 < len(bounds) else len(ws)
        s0 = 0 if g is None else g[1]
        e0 = bounds[bi + 1][1][0] if bi + 1 < len(bounds) else len(a)
        seg = ws[w0:w1]; wt = np.array([len(re.sub(r"\W", "", w)) + 1.5 for w in seg], float)
        edges = s0 + (e0 - s0) * np.concatenate([[0], np.cumsum(wt) / wt.sum()])
        for m, w in enumerate(seg):
            words.append({"word": w, "line": li, "start": round((p + edges[m]) / sr, 3), "end": round((p + edges[m + 1]) / sr, 3)})
json.dump(words, open(out + "_words.json", "w"), indent=1)
print(f"{out}.wav: {total / sr:.2f} s, {len(words)} words, {len(lines)} lines ({voice}, speed {speed}, gap {gap} s)")

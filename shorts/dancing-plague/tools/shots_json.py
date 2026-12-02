"""Write out/dancing/shots.json for scripts/short_qa.py: the shot ranges, crossfades, flash and camera kicks of
src/videos/dancing/dstory.ts, recomputed from the same cues.ts (keep in step with dstory.ts)."""
import json, re
C = {k: float(v) for k, v in re.findall(r"(\w+): ([\d.]+),", open("src/videos/dancing/cues.ts").read())}
k = lambda t: round((t - 0.15) * 30)
TOTAL = round((C["end"] + 0.6) * 30)
B = [0] + [k(C[n]) for n in ["dozens", "setting", "but", "frau", "collapseLine", "thirty", "council", "luckily", "unluckily", "stage",
                               "historians", "ever", "believed", "finally", "weddings", "worst", "twist"]] + [TOTAL]
shots = [{"id": i + 1, "a": B[i], "b": B[i + 1]} for i in range(18)]
XF = {6: 8, 7: 8, 14: 8, 15: 8, 17: 8, 18: 8}
xfade = [[shots[i - 1]["a"] - x // 2, shots[i - 1]["a"] + x // 2] for i, x in XF.items()]
flash = k(C["setting"]) - 2
kicks = [[round(C[n] * 30), round(C[n] * 30) + 8] for n in ["collapses", "unluckily", "moreDancing", "banned"]]
json.dump({"shots": shots, "xfade": xfade, "flash": [flash, flash + 4], "planned": kicks}, open("out/dancing/shots.json", "w"), indent=1)
print(TOTAL, "frames;", [(s["id"], s["a"], s["b"]) for s in shots])

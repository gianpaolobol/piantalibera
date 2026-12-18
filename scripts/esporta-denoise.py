#!/usr/bin/env python3
# [Claude] H-13 — Riduzione del rumore con AI per il render fotorealistico — 2026-12-18
# Costruisce in ONNX la rete U-Net di Intel Open Image Denoise (Apache 2.0) con i suoi pesi ufficiali,
# senza PyTorch: il grafo si scrive direttamente (convoluzioni 3×3, ReLU, max pool, ingrandimento, concatenazione).
# Dentro il modello c'è tutta la catena di OIDN per le immagini HDR:
#   colore × esposizione → curva PU normalizzata → [colore, albedo, normale·0,5+0,5] → U-Net → ≥ 0 → PU inversa → ÷ esposizione
# Ingressi: color, albedo, normal (1×3×H×W, H e W multipli di 16), exposure (1). Uscita: denoised (1×3×H×W).
#
# Pesi: file .tza ufficiali (github.com/RenderKit/oidn-weights, rete «rt_hdr_calb_cnrm_small»: albedo e normali
# senza rumore, come il G-buffer del nostro ray tracing). Si possono anche estrarre, identici byte per byte
# (controllo SHA-256 con i puntatori LFS del repository ufficiale), dalla libreria del pacchetto PyPI «pyoidn».
#
# Uso: python3 scripts/esporta-denoise.py <pesi.tza> <uscita.onnx> [--verifica]
import sys, struct
import numpy as np
import onnx
from onnx import helper, TensorProto, numpy_helper

def read_tza(path):
    d = open(path, "rb").read()
    magic, vmaj, vmin = struct.unpack_from("<HBB", d, 0)
    if magic != 0x41D7 or vmaj != 2: raise SystemExit("file .tza non valido")
    tab = struct.unpack_from("<Q", d, 4)[0]; n = struct.unpack_from("<I", d, tab)[0]; p = tab + 4; out = {}
    for _ in range(n):
        L = struct.unpack_from("<H", d, p)[0]; p += 2; name = d[p:p+L].decode(); p += L
        nd = d[p]; p += 1; shape = struct.unpack_from("<%dI" % nd, d, p); p += 4 * nd
        layout = d[p:p+nd].decode(); p += nd; dt = chr(d[p]); p += 1; off = struct.unpack_from("<Q", d, p)[0]; p += 8
        dtype = {"f": np.float32, "h": np.float16}[dt]
        out[name] = np.frombuffer(d, dtype=dtype, count=int(np.prod(shape)), offset=off).reshape(shape).astype(np.float32)
    return out

# curva PU (OIDN training/color.py), normalizzata al massimo HDR
PU = dict(A=1.41283765e+03, B=1.64593172e+00, C=4.31384981e-01, D=-2.94139609e-03, E=1.92653254e-01, F=6.26026094e-03,
          G=9.98620152e-01, Y0=1.57945760e-06, Y1=3.22087631e-02, X0=2.23151711e-03, X1=3.70974749e-01)
def pu_fwd_np(y):
    return np.where(y <= PU["Y0"], PU["A"] * y, np.where(y <= PU["Y1"], PU["B"] * np.power(np.maximum(y, 0), PU["C"]) + PU["D"], PU["E"] * np.log(y + PU["F"]) + PU["G"]))
def pu_inv_np(x):
    return np.where(x <= PU["X0"], x / PU["A"], np.where(x <= PU["X1"], np.power(np.maximum((x - PU["D"]) / PU["B"], 0), 1 / PU["C"]), np.exp((x - PU["G"]) / PU["E"]) - PU["F"]))
NORM = 1.0 / float(pu_fwd_np(np.float64(65504.0)))

ENC = ["enc_conv0", "enc_conv1", "enc_conv2", "enc_conv3", "enc_conv4", "enc_conv5a", "enc_conv5b"]

def build(w):
    nodes, inits = [], []
    def const(name, val):
        inits.append(numpy_helper.from_array(np.asarray(val, dtype=np.float32), name)); return name
    k = [0]
    def tmp(prefix): k[0] += 1; return f"{prefix}_{k[0]}"
    def op(t, ins, **attrs):
        o = tmp(t); nodes.append(helper.make_node(t, ins, [o], **attrs)); return o
    def conv(x, name, relu=True):
        const(name + ".weight", w[name + ".weight"]); const(name + ".bias", w[name + ".bias"])
        y = op("Conv", [x, name + ".weight", name + ".bias"], kernel_shape=[3, 3], pads=[1, 1, 1, 1])
        return op("Relu", [y]) if relu else y
    def pool(x): return op("MaxPool", [x], kernel_shape=[2, 2], strides=[2, 2])
    sc = const("scales2", [1, 1, 2, 2])
    def up(x): return op("Resize", [x, "", sc], mode="nearest", coordinate_transformation_mode="asymmetric", nearest_mode="floor")
    def cat(*xs): return op("Concat", list(xs), axis=1)
    c = lambda name, v: const(name, [v])
    for key, v in PU.items(): c("pu_" + key, v)
    c("pu_norm", NORM); c("pu_invC", 1 / PU["C"]); c("half", 0.5)
    # ingresso: esposizione e curva PU
    y = op("Relu", [op("Mul", ["color", "exposure"])])
    lin = op("Mul", ["pu_A", y])
    mid = op("Add", [op("Mul", ["pu_B", op("Pow", [y, "pu_C"])]), "pu_D"])
    hi = op("Add", [op("Mul", ["pu_E", op("Log", [op("Add", [y, "pu_F"])])]), "pu_G"])
    pu = op("Where", [op("LessOrEqual", [y, "pu_Y0"]), lin, op("Where", [op("LessOrEqual", [y, "pu_Y1"]), mid, hi])])
    pu = op("Mul", [pu, "pu_norm"])
    nrm = op("Add", [op("Mul", ["normal", "half"]), "half"])
    inp = cat(pu, "albedo", nrm)
    # U-Net (OIDN training/model.py)
    x = conv(inp, "enc_conv0"); x = conv(x, "enc_conv1"); p1 = pool(x)
    x = conv(p1, "enc_conv2"); p2 = pool(x)
    x = conv(p2, "enc_conv3"); p3 = pool(x)
    x = conv(p3, "enc_conv4"); x = pool(x)
    x = conv(x, "enc_conv5a"); x = conv(x, "enc_conv5b")
    x = cat(up(x), p3); x = conv(x, "dec_conv4a"); x = conv(x, "dec_conv4b")
    x = cat(up(x), p2); x = conv(x, "dec_conv3a"); x = conv(x, "dec_conv3b")
    x = cat(up(x), p1); x = conv(x, "dec_conv2a"); x = conv(x, "dec_conv2b")
    x = cat(up(x), inp); x = conv(x, "dec_conv1a"); x = conv(x, "dec_conv1b")
    x = conv(x, "dec_conv0", relu=False)
    # uscita: ≥ 0, PU inversa, ÷ esposizione
    x = op("Div", [op("Relu", [x]), "pu_norm"])
    a = op("Div", [x, "pu_A"])
    b = op("Pow", [op("Relu", [op("Div", [op("Sub", [x, "pu_D"]), "pu_B"])]), "pu_invC"])
    cc = op("Sub", [op("Exp", [op("Div", [op("Sub", [x, "pu_G"]), "pu_E"])]), "pu_F"])
    yv = op("Where", [op("LessOrEqual", [x, "pu_X0"]), a, op("Where", [op("LessOrEqual", [x, "pu_X1"]), b, cc])])
    nodes.append(helper.make_node("Div", [yv, "exposure"], ["denoised"]))
    T = lambda n: helper.make_tensor_value_info(n, TensorProto.FLOAT, [1, 3, "H", "W"])
    g = helper.make_graph(nodes, "oidn_rt_hdr_calb_cnrm_small", [T("color"), T("albedo"), T("normal"),
        helper.make_tensor_value_info("exposure", TensorProto.FLOAT, [1])], [T("denoised")], inits)
    m = helper.make_model(g, opset_imports=[helper.make_opsetid("", 17)], producer_name="pianta-libera")
    m.ir_version = 8
    m.doc_string = "Intel Open Image Denoise, rete rt_hdr_calb_cnrm_small (Apache 2.0). Grafo scritto da scripts/esporta-denoise.py."
    onnx.checker.check_model(m)
    return m

# riferimento in NumPy (per la verifica)
def ref(w, color, albedo, normal, exposure):
    def conv(x, name, relu=True):
        W, B = w[name + ".weight"], w[name + ".bias"]; C, H, Wd = x.shape
        xp = np.pad(x, ((0, 0), (1, 1), (1, 1))); out = np.zeros((W.shape[0], H, Wd), np.float64)
        for i in range(3):
            for j in range(3): out += np.einsum("oc,chw->ohw", W[:, :, i, j], xp[:, i:i+H, j:j+Wd])
        out += B[:, None, None]; return np.maximum(out, 0) if relu else out
    pool = lambda x: x.reshape(x.shape[0], x.shape[1] // 2, 2, x.shape[2] // 2, 2).max(axis=(2, 4))
    up = lambda x: x.repeat(2, 1).repeat(2, 2)
    inp = np.concatenate([pu_fwd_np(np.maximum(color * exposure, 0)) * NORM, albedo, normal * .5 + .5])
    x = conv(inp, "enc_conv0"); x = conv(x, "enc_conv1"); p1 = pool(x); x = conv(p1, "enc_conv2"); p2 = pool(x)
    x = conv(p2, "enc_conv3"); p3 = pool(x); x = conv(p3, "enc_conv4"); x = pool(x)
    x = conv(x, "enc_conv5a"); x = conv(x, "enc_conv5b")
    x = conv(np.concatenate([up(x), p3]), "dec_conv4a"); x = conv(x, "dec_conv4b")
    x = conv(np.concatenate([up(x), p2]), "dec_conv3a"); x = conv(x, "dec_conv3b")
    x = conv(np.concatenate([up(x), p1]), "dec_conv2a"); x = conv(x, "dec_conv2b")
    x = conv(np.concatenate([up(x), inp]), "dec_conv1a"); x = conv(x, "dec_conv1b")
    x = conv(x, "dec_conv0", relu=False)
    return pu_inv_np(np.maximum(x, 0) / NORM) / exposure

if __name__ == "__main__":
    if len(sys.argv) < 3: raise SystemExit(__doc__ or "uso: esporta-denoise.py pesi.tza uscita.onnx [--verifica]")
    w = read_tza(sys.argv[1]); m = build(w); onnx.save(m, sys.argv[2])
    print("scritto", sys.argv[2], sum(v.size for v in w.values()), "pesi")
    if "--verifica" in sys.argv:
        import onnxruntime as ort
        rng = np.random.default_rng(1); H = W = 32
        col = (rng.random((3, H, W)) * 2).astype(np.float32); alb = rng.random((3, H, W)).astype(np.float32)
        nr = rng.random((3, H, W)).astype(np.float32) * 2 - 1; e = np.array([0.7], np.float32)
        s = ort.InferenceSession(sys.argv[2], providers=["CPUExecutionProvider"])
        o = s.run(None, {"color": col[None], "albedo": alb[None], "normal": nr[None], "exposure": e})[0][0]
        r = ref(w, col.astype(np.float64), alb, nr, 0.7)
        err = np.abs(o - r).max() / (np.abs(r).max() + 1e-9)
        print("scarto massimo relativo ONNX/NumPy:", err)
        if not err < 1e-3: raise SystemExit("verifica NON superata")

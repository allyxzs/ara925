#!/usr/bin/env python3
"""Gera assets/print.png e assets/demo.gif (820x460) do ARA 925.

Desenha a sala de aula (quadro-negro de giz, carteiras, trilha de
pegadas no chão de tábuas) com os dados REAIS da demo, lidos de
`./bin/ara925 demo --json`. O GIF anima as pegadas avançando pelo
chão, uma habilidade por quadro. Determinístico, só PIL.
"""
import json
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

RAIZ = Path(__file__).resolve().parent.parent
LARG, ALT = 820, 460
SERIF = "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf"
SERIF_R = "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf"
SANS = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
SANS_B = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"


def fonte(caminho, tamanho):
    return ImageFont.truetype(caminho, tamanho)


def pct(v):
    return f"{v * 100:.1f}".replace(".", ",") + "%"


def pegada(d, x, y, cor, angulo):
    """Pegada simples: sola + calcanhar, desenhada numa camada e colada girada."""
    camada = Image.new("RGBA", (30, 52), (0, 0, 0, 0))
    cd = ImageDraw.Draw(camada)
    cd.ellipse([6, 14, 24, 50], fill=cor)
    cd.ellipse([8, 2, 22, 16], fill=cor)
    camada = camada.rotate(angulo, resample=Image.BILINEAR, expand=False)
    return camada, (int(x), int(y))


def cena(demo, pegadas_feitas):
    img = Image.new("RGB", (LARG, ALT), (232, 220, 192))
    d = ImageDraw.Draw(img, "RGBA")
    # Parede e chão de tábuas
    d.rectangle([0, 300, LARG, ALT], fill=(138, 90, 51))
    for y in range(318, ALT, 26):
        d.line([0, y, LARG, y], fill=(110, 69, 35), width=2)
    for x in range(60, LARG, 150):
        d.line([x, 300, x - 30, ALT], fill=(118, 75, 40), width=2)
    d.rectangle([0, 292, LARG, 302], fill=(93, 55, 23))
    # Janela à direita
    d.rectangle([668, 36, 786, 196], fill=(93, 55, 23))
    d.rectangle([678, 46, 776, 186], fill=(190, 220, 232))
    d.line([727, 46, 727, 186], fill=(93, 55, 23), width=6)
    d.line([678, 116, 776, 116], fill=(93, 55, 23), width=6)
    d.ellipse([742, 58, 766, 82], fill=(255, 215, 94))
    # Quadro-negro com moldura
    d.rectangle([36, 26, 640, 272], fill=(93, 55, 23))
    d.rectangle([50, 40, 626, 252], fill=(39, 68, 53))
    d.rectangle([50, 252, 626, 262], fill=(74, 44, 17))  # calha
    d.rounded_rectangle([70, 254, 116, 260], 3, fill=(253, 253, 244))  # giz
    d.rounded_rectangle([126, 254, 158, 260], 3, fill=(243, 198, 211))
    d.rectangle([560, 250, 612, 260], fill=(107, 68, 35))  # apagador
    giz = (244, 241, 228)
    d.text((72, 56), "ARA 925 · Educação do Futuro", font=fonte(SERIF, 27), fill=giz)
    d.text((72, 92), "Currículo vivo no quadro de giz", font=fonte(SERIF_R, 16),
           fill=(217, 226, 207))
    a = demo["analise"]
    prox = a["proxima"]
    d.line([72, 122, 604, 122], fill=(244, 241, 228, 120), width=2)
    d.text((72, 130), f"Próxima lição: {prox['titulo']} ({pct(prox['dominio'])})",
           font=fonte(SERIF, 21), fill=(255, 215, 94))
    # Linhas de giz com barras das 6 primeiras habilidades
    y = 168
    for linha in a["linhas"][:4]:
        marca = "★" if linha["dominada"] else ("→" if linha["id"] == prox["id"] else "·")
        d.text((72, y), f"{marca} {linha['id']}", font=fonte(SANS, 15), fill=giz)
        d.rectangle([218, y + 3, 418, y + 13], fill=(58, 90, 71))
        d.rectangle([218, y + 3, 218 + 200 * linha["dominio"], y + 13],
                    fill=(255, 215, 94) if linha["dominada"] else (143, 208, 160))
        d.text((428, y), pct(linha["dominio"]), font=fonte(SANS, 15), fill=giz)
        y += 22
    # Carteiras (fileira da frente)
    rotulos = [l["id"] for l in a["linhas"][:5]]
    for i, rotulo in enumerate(rotulos):
        x = 52 + i * 152
        d.polygon([(x, 322), (x + 128, 322), (x + 142, 352), (x - 14, 352)],
                  fill=(201, 143, 78), outline=(110, 69, 28))
        d.rectangle([x + 6, 352, x + 16, 392], fill=(76, 53, 32))
        d.rectangle([x + 112, 352, x + 122, 392], fill=(76, 53, 32))
        d.rectangle([x + 18, 330, x + 62, 344], fill=(253, 246, 223),
                    outline=(138, 90, 43))  # caderno
        d.text((x + 70, 330), rotulo, font=fonte(SANS_B, 13), fill=(58, 40, 18))
    # Trilha de pegadas no chão: uma por habilidade
    for i, linha in enumerate(a["linhas"]):
        x = 56 + i * 62
        y = 402 if i % 2 == 0 else 416
        feita = i < pegadas_feitas
        cor = (30, 17, 7, 225) if feita else (43, 26, 12, 70)
        camada, pos = pegada(d, x, y, cor, -10 if i % 2 == 0 else 10)
        img.paste(camada, pos, camada)
    d = ImageDraw.Draw(img, "RGBA")
    d.text((52, 436), f"{len(a['dominadas'])} dominadas · fronteira: "
           f"{', '.join(a['fronteira'])} · BKT simplificado (brinquedo)",
           font=fonte(SANS, 14), fill=(247, 236, 212))
    return img


def main():
    saida = subprocess.run(
        [str(RAIZ / "bin" / "ara925"), "demo", "--json"],
        capture_output=True, text=True, check=True,
    )
    demo = json.loads(saida.stdout)
    total = len(demo["analise"]["linhas"])
    # Print: pegadas das dominadas + a da próxima lição a caminho
    cena(demo, len(demo["analise"]["dominadas"]) + 1).save(RAIZ / "assets" / "print.png")
    quadros = [cena(demo, k) for k in range(total + 1)]
    quadros[0].save(
        RAIZ / "assets" / "demo.gif",
        save_all=True,
        append_images=quadros[1:],
        duration=420,
        loop=0,
    )
    print(f"print.png e demo.gif ({len(quadros)} quadros) gerados em assets/")


if __name__ == "__main__":
    main()

"""Buduje wlasne drzewo debiutow z podzialem na Elo z partii Lichess (CC0).
Czyta strumien i konczy po --partie, wiec nie sciaga calego pliku miesiecznego (~30 GB).
pip install zstandard chess
python debiuty_wg_elo.py 2026-11 debiuty.sqlite --partie 200000 --min-elo 1000 --max-elo 2000
Elo w skali Lichess (chess.com rapid 1000 to orientacyjnie Lichess 1400-1550).
"""
import argparse, io, re, sqlite3, urllib.request
from collections import defaultdict
import chess, zstandard

p = argparse.ArgumentParser()
p.add_argument("miesiac", help="RRRR-MM")
p.add_argument("baza")
p.add_argument("--plik")
p.add_argument("--partie", type=int, default=200000)
p.add_argument("--polruchy", type=int, default=20)
p.add_argument("--min-elo", type=int, default=1000)
p.add_argument("--max-elo", type=int, default=2000)
p.add_argument("--min-partii", type=int, default=5)
a = p.parse_args()

url = f"https://database.lichess.org/standard/lichess_db_standard_rated_{a.miesiac}.pgn.zst"
src = open(a.plik, "rb") if a.plik else urllib.request.urlopen(
    urllib.request.Request(url, headers={"User-Agent": "chess-trainer-setup"}))
smieci = re.compile(r"\{[^}]*\}|\d+\.+|[?!]+")
wynik = {"1-0": 0, "1/2-1/2": 1, "0-1": 2}
licz = defaultdict(lambda: [0, 0, 0])   # (pozycja, przedzial Elo, ruch) -> biale/remis/czarne
tagi, ile = {}, 0
with src, zstandard.ZstdDecompressor().stream_reader(src, read_across_frames=True) as r:
    for linia in io.TextIOWrapper(r, encoding="utf-8"):
        if linia.startswith("["):
            k, v = linia[1:].split(" ", 1)
            tagi[k] = v.strip()[1:-2]
            continue
        if not linia.strip() or not tagi:
            continue
        t, tagi = tagi, {}
        # bullet zniekształca debiuty (pre-move), boty nie sa ludzmi
        if ("Bullet" in t.get("Event", "") or t.get("Result") not in wynik
                or "BOT" in (t.get("WhiteTitle"), t.get("BlackTitle"))):
            continue
        try:
            srednie = (int(t["WhiteElo"]) + int(t["BlackElo"])) // 2
        except (KeyError, ValueError):
            continue
        if not a.min_elo <= srednie < a.max_elo:
            continue
        elo = srednie // 200 * 200
        b, i = chess.Board(), wynik[t["Result"]]
        for san in smieci.sub(" ", linia).split()[:a.polruchy]:
            if san in wynik:
                break
            m = b.parse_san(san)
            licz[b.epd(), elo, m.uci()][i] += 1
            b.push(m)
        ile += 1
        if ile >= a.partie:
            break
db = sqlite3.connect(a.baza)
db.executescript("""DROP TABLE IF EXISTS ruchy;
CREATE TABLE ruchy(epd TEXT, elo INT, uci TEXT, biale INT, remis INT, czarne INT, PRIMARY KEY(epd, elo, uci)) WITHOUT ROWID;""")
db.executemany("INSERT INTO ruchy VALUES(?,?,?,?,?,?)",
               ((*k, *v) for k, v in licz.items() if sum(v) >= a.min_partii))
db.commit()
print(f"Partie: {ile}, wiersze: {db.execute('SELECT count(*) FROM ruchy').fetchone()[0]}")

"""Pobiera baze zadan Lichess (CC0) i wybiera rowna probke z kazdego przedzialu trudnosci.
pip install zstandard
python zadania.py zadania.csv --na-przedzial 2000
Opcjonalnie: --plik lichess_db_puzzle.csv.zst (gdy masz juz pobrany plik)
"""
import argparse, csv, io, random, urllib.request
import zstandard

URL = "https://database.lichess.org/lichess_db_puzzle.csv.zst"
p = argparse.ArgumentParser()
p.add_argument("wyjscie")
p.add_argument("--plik")
p.add_argument("--na-przedzial", type=int, default=2000)
p.add_argument("--szerokosc", type=int, default=100)
p.add_argument("--max-rd", type=int, default=90)
p.add_argument("--min-popularnosc", type=int, default=80)
p.add_argument("--min-zagran", type=int, default=300)
a = p.parse_args()

random.seed(1)
kosze, widziane, wszystkie = {}, {}, 0
src = open(a.plik, "rb") if a.plik else urllib.request.urlopen(
    urllib.request.Request(URL, headers={"User-Agent": "chess-trainer-setup"}))
with src, zstandard.ZstdDecompressor().stream_reader(src, read_across_frames=True) as r:
    czytnik = csv.DictReader(io.TextIOWrapper(r, encoding="utf-8", newline=""))
    pola = czytnik.fieldnames
    for w in czytnik:
        wszystkie += 1
        if (int(w["RatingDeviation"]) > a.max_rd or int(w["Popularity"]) < a.min_popularnosc
                or int(w["NbPlays"]) < a.min_zagran):
            continue
        k = int(w["Rating"]) // a.szerokosc * a.szerokosc
        n = widziane[k] = widziane.get(k, 0) + 1
        kosz = kosze.setdefault(k, [])
        if len(kosz) < a.na_przedzial:          # reservoir sampling: kazde zadanie ma rowna szanse
            kosz.append(w)
        elif (j := random.randrange(n)) < a.na_przedzial:
            kosz[j] = w
with open(a.wyjscie, "w", newline="", encoding="utf-8") as f:
    out = csv.DictWriter(f, pola)
    out.writeheader()
    for k in sorted(kosze):
        out.writerows(kosze[k])
        print(f"{k}-{k + a.szerokosc - 1}: {len(kosze[k])} z {widziane[k]}")
print(f"Przejrzano {wszystkie}, zapisano {sum(map(len, kosze.values()))}")

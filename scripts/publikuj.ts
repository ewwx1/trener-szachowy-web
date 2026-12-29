// Publikuje aplikację na GitHub Pages: gałąź main = kod źródłowy (wymagany przez GPL/AGPL), gh-pages = zbudowana strona.
// Osobne publiczne repo, bez historii i prywatnych notatek z repo roboczego. Uruchom: node scripts/publikuj.ts
import { execFileSync } from 'node:child_process'
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const korzen = join(dirname(fileURLToPath(import.meta.url)), '..')
const REPO = 'trener-szachowy-web'
const ADRES = 'https://github.com/ewwx1/' + REPO + '.git'
// adres "noreply", żeby w publicznej historii nie było prywatnego e-maila
const AUTOR = ['-c', 'user.name=ewwx1', '-c', 'user.email=364511717+ewwx1@users.noreply.github.com']
const PRYWATNE = ['KONTEKST.md']

const uruchom = (program: string, args: string[], cwd = korzen, env = process.env) => execFileSync(program, args, { cwd, env, stdio: ['ignore', 'pipe', 'inherit'] }).toString()
const git = (cwd: string, ...args: string[]) => uruchom('git', [...AUTOR, ...args], cwd)

async function wypchnij(katalog: string, galaz: string, opis: string) {
  git(katalog, 'init', '-q', '-b', galaz)
  git(katalog, '-c', 'core.autocrlf=false', 'add', '-A')
  git(katalog, 'commit', '-q', '-m', opis)
  git(katalog, 'push', '-q', '--force', ADRES, galaz)
}

const tmp = await mkdtemp(join(tmpdir(), 'publikacja-'))
try {
  const zrodla = join(tmp, 'zrodla')
  for (const plik of uruchom('git', ['ls-files']).split('\n').filter((p) => p && !PRYWATNE.includes(p))) {
    await mkdir(dirname(join(zrodla, plik)), { recursive: true })
    await cp(join(korzen, plik), join(zrodla, plik))
  }
  const strona = join(tmp, 'strona')
  uruchom(process.execPath, [join(korzen, 'node_modules/vite/bin/vite.js'), 'build', '--outDir', strona, '--logLevel', 'error'], korzen, { ...process.env, BAZA: `/${REPO}/` })
  await writeFile(join(strona, '.nojekyll'), '')
  await writeFile(join(strona, 'LICENSE'), await readFile(join(korzen, 'LICENSE')))
  await wypchnij(zrodla, 'main', 'Kod źródłowy opublikowanej wersji')
  await wypchnij(strona, 'gh-pages', 'Opublikowana wersja')
  console.log(`Wysłane. Strona: https://ewwx1.github.io/${REPO}/ (GitHub odświeża ją w kilka minut)`)
} finally {
  await rm(tmp, { recursive: true, force: true })
}

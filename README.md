# 💣 CrashBomber

Jogo de bombas para **Android** em estilo desenho animado: solte bombas, exploda os blocos, pegue poderes,
derrote os monstros e encontre a saída escondida. São **100 fases em 10 mundos**, e **a cada 10 fases tem um chefão**.

## Como funciona

- **Explosão em cruz**: a bomba estoura depois de ~2 s e o fogo vai em linha reta até bater numa parede.
  Bombas acendem outras bombas em **cadeia**.
- **Blocos destrutíveis** escondem **poderes**: Bomba +1, Fogo +1, Patins, Chute (empurra bombas),
  Escudo, Coração, Superfogo, Atravessa-blocos e Relógio (congela os monstros). Também escondem **moedas**.
- **A saída** está debaixo de um dos blocos e só abre quando **todos os monstros** forem derrotados.
- **8 tipos de monstro**, liberados aos poucos: Gosma, Morcego, Fantasminha (atravessa blocos), Cuspidor (atira),
  Caçador (persegue), Bombinha (explode perto de você), Besouro Tanque (3 de vida) e Ninja (persegue e foge das bombas).
- **Cada fase vale até 3 estrelas**: passar, passar sem levar dano e passar dentro do tempo.
- **Loja** com melhorias permanentes (bombas, fogo, velocidade, corações, chute, ímã de moedas) e roupas novas.

## Os 10 mundos e seus chefões

| Mundo | Fases | Chefão (fase) |
|---|---|---|
| 1. Jardim Bombástico | 1–10 | Rei Gosma — pula em você e se divide |
| 2. Deserto Escaldante | 11–20 | Escorpião Rei — tiros e investida |
| 3. Picos Gelados | 21–30 | Yeti Glacial — bolas de neve em leque e pisões |
| 4. Floresta Sombria | 31–40 | Planta Devoradora — teletransporte e chuva de sementes |
| 5. Fábrica Maluca | 41–50 | Robô Prensa — lasers em cruz e em linhas |
| 6. Vulcão Furioso | 51–60 | Dragão de Magma — chuva de fogo |
| 7. Cemitério Assombrado (escuro) | 61–70 | Rei Fantasma — fica intocável e chama fantasmas |
| 8. Caverna de Cristal (escura) | 71–80 | Tatu de Cristal — rola quebrando tudo |
| 9. Reino das Nuvens | 81–90 | Mago Trovão — raios em cruz e chuva de raios |
| 10. Fortaleza do Crash | 91–100 | CRASH, o Rei das Bombas — joga bombas, tiros e ninjas |

Todo chefão avisa antes de atacar (quadrados vermelhos piscando) e fica **furioso** com metade da vida.

## Controles

- **Joystick** no lado esquerdo da tela (arraste o dedo) e botão **BOMBA** à direita.
- No computador: setas ou `WASD`, `Espaço` para a bomba e `Esc` para pausar.

## Estrutura do projeto

```
app/src/main/java/com/crashbomber/game/MainActivity.kt   # app Android (WebView em tela cheia)
app/src/main/java/com/crashbomber/game/Updater.kt        # procura versão nova e atualiza
app/src/main/java/com/crashbomber/game/WebBundle.kt      # atualização leve (só o jogo, sem reinstalar)
app/src/main/assets/www/                                  # o jogo (HTML5 Canvas + JavaScript)
  index.html, css/style.css
  js/data.js      # mundos, monstros, chefões, poderes, loja e geração das 100 fases
  js/art.js       # toda a arte (estilo cartoon), desenhada no código
  js/game.js      # regras: movimento em grade, bombas, explosões, IA dos monstros e chefões
  js/render.js    # desenho da arena
  js/audio.js     # sons e músicas
  js/save.js      # progresso salvo
  js/main.js      # telas, controles e laço principal
```

Toda a arte é desenhada no código, em estilo cartoon (`js/art.js`). Fonte Fredoka (OFL).
Sons e músicas CC0: Kenney e "Apple Cider Juiced!" (Zane Little) — veja `audio/CREDITOS.txt`.

## Baixar / compilar o APK

Não precisa de Android Studio: o **GitHub Actions** (`.github/workflows/android.yml`) compila o APK a cada push
e publica na branch **`main`** os arquivos `crashbomber.apk`, `www.zip`, `version.json` e um README com o link de download.

- Download direto: `https://github.com/sonnac4tk/CrashBomber/raw/main/crashbomber.apk`
- O app confere o `version.json` ao abrir e oferece a atualização automaticamente.
  Se só o jogo mudou, baixa um pacote leve e aplica **sem reinstalar**.
- Todas as versões são assinadas com a mesma chave (`app/crashbomber-release.jks`), então instalam por cima da anterior.

## Testar no navegador

```bash
cd app/src/main/assets/www && python3 -m http.server 8000
# abra http://localhost:8000
```

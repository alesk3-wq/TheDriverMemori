# Garagem 60

Teste de direção em 60 segundos num estacionamento subterrâneo, com visual 3D retrô e ranking.

## Rodar localmente
```
cd public && python3 -m http.server 8000
```
Abra http://localhost:8000

## Ligar o ranking online (Firebase)
1. No console do Firebase, crie um projeto e adicione um **app web**.
2. O `firebaseConfig` já está em `public/firebase-config.js` (projeto thedrivermemori).
3. Em **Firestore Database**, crie o banco (modo produção).
4. Instale a CLI e publique:
```
npm i -g firebase-tools
firebase login
firebase deploy           # sobe o site (Hosting) e as regras do Firestore
```
Enquanto `firebaseConfig` for `null`, o ranking fica salvo só no navegador.

## Manobras
Burnout (segurar Shift / ○ parado; ao soltar o carro arranca mais forte), curva no freio de mão, slalom pelos 5 cones alternando lados,
giro 180°, giro 360°, ré + 180° (J-turn), 100 km/h, frenagem (entrar a mais de 50 km/h
na faixa vermelha e parar dentro dela) e volta (passar nos 4 cantos e voltar à largada).

## Controles
Teclado: W/↑ acelera, S/↓ freia/ré, A D/← → direção, Espaço freio de mão, Shift burnout.
Controle (USB/Bluetooth): ✕/A ou RT acelera, □/X ou LT freia, ○/B burnout, △/Y ou LB/RB freio de mão,
analógico ou direcional para virar, Start inicia/reinicia, Select volta ao menu.
Controle genérico com botões trocados: no menu, "Configurar controle" e aperte cada botão pedido.
O ranking marca se a volta foi feita com teclado (⌨️) ou controle (🎮).

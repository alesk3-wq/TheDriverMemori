# Garagem 60

Teste de direção em 60 segundos num estacionamento subterrâneo, com visual 3D retrô e ranking.

## Rodar localmente
```
cd public && python3 -m http.server 8000
```
Abra http://localhost:8000

## Ligar o ranking online (Firebase)
1. No console do Firebase, crie um projeto e adicione um **app web**.
2. Copie o `firebaseConfig` para `public/firebase-config.js`.
3. Em **Firestore Database**, crie o banco (modo produção).
4. Instale a CLI e publique:
```
npm i -g firebase-tools
firebase login
firebase use --add        # escolha o projeto
firebase deploy           # sobe o site (Hosting) e as regras do Firestore
```
Enquanto `firebaseConfig` for `null`, o ranking fica salvo só no navegador.

## Manobras
Burnout (W+S parado), curva no freio de mão, slalom pelos 5 cones alternando lados,
giro 180°, giro 360°, ré + 180° (J-turn), 100 km/h, frenagem (entrar a mais de 50 km/h
na faixa vermelha e parar dentro dela) e volta (passar nos 4 cantos e voltar à largada).

# 💧 Gotinha — Água, Alarmes & Agenda

Aplicativo mobile-first (PWA) delicado e fofo pensado especialmente para acompanhar a hidratação diária, gerenciar alarmes carinhosos e organizar a agenda semanal no celular.

## ✨ Funcionalidades

- **Painel diário de hidratação** com meta padrão de **2,2 litros** (`2.200 ml`, personalizável).
- **Progresso circular animado** com preenchimento suave de água e mascotinha de gotinha que muda de expressão conforme a meta avança.
- **Registro rápido** de **200 ml** (Copinho), **300 ml** (Caneca) e **500 ml** (Garrafinha), além de valor personalizado, opção de desfazer e lista dos registros do dia.
- **Confirmação visual e sonora** ao registrar água, incluindo partículas fofas e comemoração ao bater 100% da meta.
- **Área de alarmes** com horários fixos ou **por intervalo** (ex.: a cada 1 hora), opção de pausar durante compromissos da Agenda, dias da semana, toques próprios, toques do celular ou áudio personalizado no volume de alarme do Android, e popup interativo para registrar qualquer quantidade de água (`ml`).
- **Agenda semanal interativa** com seleção dos dias da semana, indicadores coloridos nos dias com tarefas, filtros por categoria (*Autocuidado*, *Saúde & Água*, *Estudos / Trabalho*, *Lazer & Amor*, *Compromissos*), alarmes próprios com escolha de toque, marcação de concluído e repetição semanal opcional.
- **Navegação inferior** entre **Início**, **Alarmes** e **Agenda** com suporte a teclado, leitores de tela e `prefers-reduced-motion`.
- **Persistência local automática** via `localStorage` e suporte a instalação no celular (PWA com `manifest.webmanifest` e `sw.js`).

## 🎨 Identidade visual

- Paleta pastel em **azul-claro**, **rosa** e **lilás**
- Cartões arredondados com sombras suaves
- Tipografia **Nunito** (com fallback arredondado offline)
- Mensagens carinhosas e microanimações delicadas

## 📱 Como usar

### 1. Testar rapidamente no computador
Abra o arquivo `index.html` diretamente no navegador (Chrome, Edge, Safari ou Firefox).

### 2. Instalar no celular como aplicativo (PWA)
Para instalar com ícone na tela inicial do Android ou iPhone e ativar cache offline + notificações:
1. Publique os arquivos desta pasta em qualquer hospedagem estática gratuita com HTTPS (por exemplo, **GitHub Pages**, **Netlify** ou **Vercel**).
2. Abra o link no celular:
   - **Android (Chrome):** Menu `⋮` → **Adicionar à tela inicial** (ou **Instalar aplicativo**).
   - **iPhone (Safari):** Botão **Compartilhar** → **Adicionar à Tela de Início**.

### 3. Gerar e instalar o `.apk` no Android (offline + alarmes nativos)
O projeto também está configurado com **Capacitor** (`@capacitor/android` + `@capacitor/local-notifications`) e fonte **Nunito** empacotada offline:
- O `.apk` pronto fica em `Gotinha.apk` (cópia de `android/app/build/outputs/apk/debug/app-debug.apk`).
- Para instalar no celular da sua namorada: envie o arquivo `Gotinha.apk` para o celular (por cabo USB, Google Drive ou WhatsApp), toque nele e permita a instalação de fontes desconhecidas quando o Android solicitar.
- Para recompilar após futuras edições em `index.html`, `styles.css` ou `app.js`:
  ```powershell
  npm run cap:sync
  cd android
  .\gradlew.bat assembleDebug
  ```

### 4. Sincronizar entre aparelhos por Bluetooth (100% sem internet)
No Android com o `Gotinha.apk` instalado:
1. Pareie os dois aparelhos uma única vez nas configurações de Bluetooth do Android (ou toque em **⚙️ Parear** dentro do app).
2. Abra a **Gotinha** nos dois aparelhos próximos e entre no ícone de **coração** no topo (**Seu cantinho fofo**).
3. Toque no outro aparelho listado em **Sincronizar por Bluetooth** — água, alarmes e agenda são mesclados automaticamente nos dois lados sem internet e sem servidor!

## 📁 Estrutura do projeto

- `index.html` — Estrutura semântica do aplicativo, navegação inferior e modais.
- `styles.css` — Sistema visual pastel, layout responsivo mobile-first e animações.
- `app.js` — Estado da aplicação, painel de hidratação, agendamento de alarmes (fixos, por intervalo e da agenda) e sincronização Bluetooth.
- `CHANGELOG.md` — Histórico completo de updates e funcionalidades implementadas em cada versão.
- `manifest.webmanifest` — Metadados PWA para instalação no celular.
- `sw.js` — Service Worker para funcionamento offline quando servido via HTTP/HTTPS.
- `assets/icon.svg` e `assets/icon-maskable.svg` — Ícones vetoriais fofos da gotinha.

## 📄 Licença e Direitos Autorais

Distribuído sob a **Licença MIT**. Consulte o arquivo [LICENSE](./LICENSE) para mais informações.

`Copyright © 2026 Lucas Marcon (@Lucas-MarconSD)`

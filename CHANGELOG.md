# 📜 Histórico de Updates — Gotinha

Registro cronológico de todas as funcionalidades implementadas no aplicativo **Gotinha** (`com.gotinhafofa.app`).

---

## v1.6 — Quantidade livre no alarme, intervalos e integração com a Agenda
- **Quantidade livre de água no popup do alarme:** o botão **Já bebi** deixou de ser travado em `200 ml`; agora inclui atalhos (`150`, `200`, `300`, `500 ml`), campo livre (`10` a `5.000 ml`, passo de `1 ml`) e memoriza o último valor usado no aparelho.
- **Registro rápido personalizado mais flexível:** campo de quantidade personalizada na tela inicial ajustado para `10` a `5.000 ml` com passo de `1 ml`.
- **Alarmes por intervalo ("a cada X tempo"):** novo modo **🔁 A cada intervalo** em **Alarmes → + Novo**, com atalhos (`30 min`, `45 min`, `1 hora`, `1h30`, `2 horas`, `3 horas`) ou valor livre (`15` a `480 min`), janela **Começa às / Termina às**, dias da semana e seleção completa de toque.
- **Pausa automática durante compromissos:** opção **🔕 Pausar nos horários da Agenda** nos alarmes por intervalo, pulando lembretes quando houver compromisso ativo no mesmo horário.
- **Alarmes nos compromissos da Agenda:** opção **🔔 Tocar alarme no celular neste horário** ao agendar itens na Agenda, com antecedência (`Na hora certa`, `5`, `10`, `15` ou `30 min antes`), seletor de toque com prévia e cancelamento automático ao concluir ou excluir o item.

---

## v1.5 — Motor nativo real de alarmes no Android
- **Agendamento exato e persistente:** criado o motor nativo em Java (`AlarmScheduler.java`, `AlarmReceiver.java`, `AlarmBootReceiver.java`, `AlarmClockPlugin.java`) usando `AlarmManager.setAlarmClock`, com reagendamento automático após reiniciar o aparelho ou alterar fuso/horário.
- **Som em volume de alarme e tela cheia:** criado o serviço em primeiro plano `AlarmRingService.java` tocando em loop no canal de áudio de **Alarme** (`USAGE_ALARM`, funcionando mesmo com o celular no silencioso ou vibrar), com vibração e notificação de tela cheia contendo **💧 Parar** e **😴 Soneca 10 min**.
- **Suporte offline a áudios personalizados:** arquivos escolhidos do celular são exportados para o armazenamento interno nativo para tocar mesmo com a tela bloqueada e o app fechado.
- **Teste rápido real:** botão **🔔 Testar alarme** agenda um disparo real após 5 segundos para validação direta com a tela bloqueada.

---

## v1.4 — Sincronização direta via Bluetooth (sem internet e sem servidor)
- **Plugin Bluetooth RFCOMM:** implementado `BluetoothSyncPlugin.java` (`GotinhaSync`, UUID dedicado) para troca bidirecional de dados diretamente entre aparelhos pareados próximos (celulares e tablet), sem depender de servidor ou conexão com a internet.
- **Escuta automática silenciosa:** ao abrir ou retornar ao app (com permissão já concedida), o aparelho fica pronto para receber sincronizações automaticamente.
- **Mesclagem inteligente:** sincronização de hidratação, alarmes, agenda, perfil e exclusões por timestamp mais recente (`updatedAt` e `deletedIds`), reagendando os alarmes nativos após receber dados.
- **Limpeza:** removida integralmente a antiga estrutura de servidor HTTP/túnel.

---

## v1.3 — Toques do celular, prévia sonora e áudios personalizados
- **Leitura de toques do sistema:** criado `PhoneSoundsPlugin.java` para listar toques de notificação e alarme instalados no Android.
- **Toques embutidos:** script `scripts/generate-sounds.mjs` gerando os arquivos `.wav` oficiais (`bell.wav`, `droplet.wav` e `lullaby.wav`) dentro de `android/app/src/main/res/raw/`.
- **Áudio/música do celular:** botão para selecionar arquivo de áudio próprio (até `8 MB`) com armazenamento local em IndexedDB e prévia instantânea ao clicar.
- **Filtros da Agenda:** chips de categoria ajustados com quebra de linha para visualizar todas as opções sem barra lateral.

---

## v1.2 — Animações da Gotinha por progresso da meta
- **Ondas e estágios da mascotinha:** o progresso circular e a Gotinha reagem conforme a porcentagem hidratada do dia:
  - `0%`: no deserto evaporando;
  - `1% a 49%`: começando a se hidratar;
  - `50% a 99%`: ficando mais forte;
  - `100%`: toda feliz, com fogos pastel e beijinho interativo ao tocar nela.

---

## v1.1 — Empacotamento Android (`Gotinha.apk`) e funcionamento offline
- **Projeto Android com Capacitor 8:** integração de `@capacitor/core`, `@capacitor/android` e `@capacitor/local-notifications`, com empacotamento local da fonte **Nunito** (`@fontsource/nunito` via `scripts/prepare-www.mjs`).
- **Identidade Android:** nome atualizado para **Gotinha** (`com.gotinhafofa.app`), com ícone adaptativo, ícone de status bar e splash screen personalizados.

---

## v1.0 — Primeira versão Web / PWA mobile-first
- **Hidratação diária:** painel com meta padrão de `2,2 L` (`2.200 ml`, personalizável), anel de progresso, registro rápido (`+200 ml`, `+300 ml`, `+500 ml`), registro personalizado, desfazer último e histórico do dia + resumo dos últimos 7 dias.
- **Alarmes:** lista de alarmes com switch de ativação, dias da semana, toques suaves sintetizados via Web Audio API e janela interativa ao tocar.
- **Agenda semanal:** calendário semanal navegável, categorias coloridas (*Autocuidado*, *Saúde & Água*, *Estudos / Trabalho*, *Lazer & Amor*, *Compromissos*), repetição semanal e conclusão de tarefas.
- **Visual e offline:** paleta pastel (azul-claro, rosa e lilás), navegação inferior (*Início*, *Alarmes*, *Agenda*), `localStorage`, `manifest.webmanifest` e Service Worker (`sw.js`).

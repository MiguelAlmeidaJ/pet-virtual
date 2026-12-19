# Ninho Pet — v0.4.0

Protótipo de um companheiro virtual original que cresce com o usuário. Nome provisório do produto e personagem inicial (Pingo). Arte própria em pixel art, sem assets de terceiros.

## Executar no Windows

Requisitos de desenvolvimento: Windows 10/11 de 64 bits, Node.js 22 ou 24, npm e uma conexão para instalar as dependências.

```powershell
npm ci
npm test
npm start
```

- Clique no gatinho para fazer carinho; arraste para reposicionar.
- Clique com o botão direito para abrir o menu; duplo clique para abrir os cuidados.
- A bandeja do sistema também abre o painel e permite encerrar o aplicativo.
- Pelo painel, altere o nome, alimente, brinque, descanse ou acorde o pet.
- O pet caminha na área útil do monitor, evita caminhar durante arraste, descanso ou inatividade longa, e pode emitir cumprimentos.
- O progresso é salvo localmente a cada ação e periodicamente. Fechar o painel não encerra o pet; escolha Sair no menu de contexto ou na bandeja para encerrar.

## Gerar um instalador

Em um computador Windows:

```powershell
npm ci
npm run dist:win
```

O Electron Builder cria o instalador NSIS em `release/`. A configuração padrão não possui certificado de assinatura de código. O Windows pode exibir um aviso de editor desconhecido para builds de desenvolvimento, portanto valide a origem. A distribuição comercial deverá utilizar assinatura de código.

Para gerar uma versão portátil em Windows:

```powershell
npx electron-builder --win portable --x64
```

O projeto inclui um workflow opcional de CI para Windows; após colocar o código em um repositório GitHub, execute manualmente o workflow **Build Windows** para gerar o instalador como artefato.

## Evolução proposta

| Fase | Idade mínima | XP mínimo |
|---|---:|---:|
| Filhote | 0 | 0 |
| Jovem | 24 horas | 30 |
| Adulto | 7 dias | 130 |

Idade e XP precisam ser alcançados. Crescimento não retrocede. Ações de cuidado concedem XP, vínculo e efeitos específicos; existem intervalos mínimos entre ações. O pet começa com uma entre três personalidades (curioso, tranquilo ou carinhoso). O tempo e o descanso continuam sendo considerados quando o aplicativo está fechado. Decaimento offline limitado; não há morte ou penalidade irreversível.

Esta curva de progressão precisa de validação com usuários e poderá ser rebalanceada.

## Demonstração web

```powershell
npm run demo
```

Abra http://127.0.0.1:4173/ui/demo.html . A demo simula um desktop; as integrações nativas são exclusivas do Electron. O botão de simulação passa um dia e executa cuidados reais pelo mesmo motor de evolução. O perfil da demonstração fica separado do perfil desktop.

Para exportar a demo em um HTML autocontido, use:

```powershell
node scripts/export-demo.cjs Ninho_Pet_Demo.html
```

## Arquitetura

- `core/engine.js`: regras determinísticas de idade, XP, humor, necessidades, cuidado e progressão. Utilizável tanto em Node quanto no navegador.
- `desktop/main.cjs`: processos, janela transparente, movimento, bandeja, preferências, detecção de inatividade, persistência e IPC.
- `desktop/preload.cjs`: ponte IPC restrita; isolamento de contexto e sandbox ativos.
- `desktop/habitat.cjs`: janelas transparentes para os objetos, reposicionamento, menus, animação da bolinha e comunicação restrita.
- `ui/props.js`: arte original dos objetos.
- `ui/sprite.js`: renderização Canvas 2D, animações e três estágios de arte original.
- `ui/panel.js`, `panel.html`: painel de cuidados.
- `ui/demo.*`: demonstração interativa.
- `tests/engine.test.cjs`: testes automatizados, sem dependências de teste.

O MVP utiliza JavaScript e Canvas 2D sem React/PixiJS para reduzir dependências e manter a demo compartilhada; TypeScript, PixiJS e integração Win32 avançada podem entrar em etapas futuras.

## Dados locais e privacidade

O arquivo `pet.json` fica no diretório de dados de usuário do Electron (normalmente em `%APPDATA%\ninho-pet\` no Windows). Não há login, servidores, telemetria, pagamentos nem coleta do conteúdo da tela. Não apague a pasta se quiser manter o progresso. Renomear o pet não altera a idade.

## Testes e próximos passos

- Testes unitários: idade/XP, preservação de estágio, necessidades, descanso, ações, dados inválidos e preferências.
- Demonstração testada em navegador headless: ações, arraste, sete dias simulados, renomear e persistência.
- Integração de janelas deve ser validada em máquina Windows real: área de trabalho, bandeja, clique/arraste, múltiplos monitores, DPI, reinício, tela cheia.
- A detecção avançada de aplicativos em tela cheia, acessórios, inicialização automática e atualização automática ainda não foram implementadas.

Próximas ideias: novos brinquedos e acessórios, vínculo influenciando comportamento e reações, personalização e interações adicionais com o desktop.

## Novidades v0.2.0 — um pet que vive no desktop

- Física de caminhada, salto e queda em coordenadas independentes de DPI. O chão é o limite inferior da área útil do monitor, imediatamente acima da barra de tarefas quando ela está na parte inferior.
- Saltos autônomos entre superfícies acessíveis de janelas comuns visíveis. O menu **Explorar uma janela** tenta um salto imediato; posicione uma janela não maximizada na metade inferior do monitor para experimentar. Janelas fechadas, minimizadas, completamente cobertas ou fora do alcance não são plataformas válidas. O pet cai até outra plataforma ou o chão se a janela de apoio desaparecer.
- Leitura nativa apenas da geometria das janelas pelo PowerShell e APIs Win32/DWM, sem capturar tela, títulos, texto, teclado, conteúdo ou telemetria. Se o Windows bloquear o leitor, o pet continua caminhando pelo chão.
- Deitar, cochilos espontâneos, retorno da inatividade, reação à proximidade do cursor e miados sintetizados originais quando sente fome ou falta de atenção. Os miados respeitam um intervalo de três minutos e não tocam enquanto o computador está ocioso ou o pet dorme. Sons, plataformas e descanso espontâneo podem ser desativados.
- A opção **Mostrar pet na barra de tarefas** reposiciona o companheiro no monitor do cursor. O modo diagnóstico continua disponível.
- Simulações de movimento e testes de evolução; o leitor de janelas e a integração de escala/transparência ainda devem ser validados no Windows real.


## Novidades v0.3.0 — personalidade e novas brincadeiras

- Poses originais: sentar, observar, limpar as patinhas, bocejar, espreguiçar, rolar, espiar, caçar algo imaginário, correr e agarrar-se à borda. As animações de descanso, salto e brincadeira também foram aprimoradas.
- Escalada: o pet vai até a borda mais próxima do monitor, sobe, faz uma pausa e escorrega de volta ao chão. A altura aumenta conforme a fase de vida. Se estiver sobre uma janela, primeiro desce até o chão. Toda a janela transparente permanece limitada à área útil do monitor.
- Brincadeira com o cursor: aproxime o mouse devagar, ao lado do pet; ele acompanha o movimento horizontal por alguns segundos mantendo distância de pelo menos 105 DIP ao se aproximar. Durante a perseguição, o pet é totalmente click-through. Movimentos muito rápidos, mudança de monitor ou de altura interrompem a brincadeira. Nunca são simulados cliques ou movimentos do ponteiro real.
- Corridas de alegria e truques curtos selecionados por personalidade, humor e energia. O comportamento utiliza intervalos aleatórios moderados e evita repetições imediatas.
- Diário permanente de primeiras descobertas (escalada, exploração, perseguição, corrida e truques). Os eventos autônomos não geram XP artificial.
- Botões no painel e menu da bandeja: Escalar, Cursor, Truque, Corrida. O modo foco mantém o pet tranquilo e suprime interrupções autônomas; pode ser desligado a qualquer momento.
- Sem dependências novas, sem captura de conteúdo da tela ou teclado. As posições do cursor são usadas em memória para a brincadeira e não são armazenadas.
- O motor de física, o diretor de atividades e a renderização foram testados em simulação. Os usos reais de escalada, cursor e click-through devem ser validados no Windows.


## Novidades v0.4.0 — o cantinho do pet

- Quatro objetos visíveis acima da barra de tarefas: pote de comida (4 porções), pote de água (5 porções), caminha e bolinha de lã. Arraste cada um horizontalmente para organizar o chão. As posições e os estoques são salvos.
- O pet procura os objetos no monitor em que está, desce de janelas e caminha até eles. Come ou bebe somente ao chegar, dorme na caminha e empurra a bolinha, que rola pelo chão antes de ele ir atrás dela.
- Novo indicador de hidratação, ação direta **Água** no painel e miado de sede. A ação direta continua disponível mesmo sem os objetos.
- Em **O cantinho do pet**, clique em **Chamar**, **Encher**, **Ocultar/Mostrar** ou **Organizar objetos**. No desktop, um clique em um pote parcialmente vazio o reabastece; um clique em um objeto pronto chama o pet. O menu de contexto permite escolher as ações explicitamente.
- O cuidado autônomo usa as necessidades e intervalos de descanso/diversão. Os usos são registrados no diário sem gerar XP automático. Modo foco e caminhadas pausadas interrompem deslocamentos; as preferências permitem ocultar todos os objetos ou desativar o uso espontâneo.
- Perfis anteriores são migrados automaticamente, mantendo idade, XP, vínculo, descobertas e configurações.
- Objetos seguem a área útil do monitor; para mover o ambiente para o monitor atual do pet, use **Organizar objetos**. Objetos não são exibidos na demonstração web (que mantém as ações diretas).
- Sem novas dependências. Simulações automatizadas incluem o processo principal, deslocamento até objetos, estoque, rolagem da bolinha, descanso, arraste/limites, ocultação e uso autônomo. Composição, cliques, pass-through e múltiplos monitores ainda precisam de validação em Windows real.
